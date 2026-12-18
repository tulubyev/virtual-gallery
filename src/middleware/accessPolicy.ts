// src/middleware/accessPolicy.ts
// Единая политика доступа к /api: «метод + путь → кто допущен». Первое совпавшее правило побеждает.
// Всё, что не описано: чтение — любой вошедший пользователь, изменение — только администратор.
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import pool from '../config/database';
import { getJwtSecret } from '../config/jwt';
import { issuedBeforePasswordChange, queryWithFallback } from '../services/userSession';

export interface SessionUser {
  user_id: number;
  role: string;
  email: string;
  username: string;
  /** Администратор выдал временный пароль: пока он не сменён, доступны только профиль и смена пароля */
  must_change_password?: boolean;
}

// 'public' — без входа; 'auth' — любой вошедший; массив — перечень допустимых ролей
export type Access = 'public' | 'auth' | readonly string[];

export interface Rule {
  methods: readonly string[];
  path: RegExp;
  access: Access;
  /** Группа regex, содержащая id пользователя: доступ только владельцу (админ — исключение). */
  ownerGroup?: number;
  /** Для 'public': если запрос пришёл с действительным токеном, положить пользователя в req.user (гость остаётся гостем). */
  identify?: boolean;
}

const GET = ['GET', 'HEAD'] as const;
const WRITE = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;
const ALL = [...GET, ...WRITE] as const;
const ADMIN = ['admin'] as const;
const CURATORS = ['admin', 'curator'] as const;
const STAFF = ['admin', 'curator', 'staff'] as const;
const BIDDERS = ['admin', 'auction_participant'] as const;
const GUIDES = ['admin', 'tour_guide'] as const;

export const RULES: readonly Rule[] = [
  // ── служебные и вход ────────────────────────────────────────────────
  { methods: GET, path: /^\/(health|ai\/health|public-config)$/, access: 'public' },
  { methods: ALL, path: /^\/infra\/status$/, access: ADMIN },
  { methods: ['POST'], path: /^\/auth\/(login|register|refresh)$/, access: 'public' },
  { methods: GET, path: /^\/auth\/verify$/, access: 'public' }, // сам проверяет токен
  { methods: ALL, path: /^\/auth\/me(\/.*)?$/, access: 'auth' },

  // ── администрирование ───────────────────────────────────────────────
  { methods: ALL, path: /^\/admin(\/.*)?$/, access: ADMIN },

  // ── галерея ─────────────────────────────────────────────────────────
  { methods: GET, path: /^\/gallery\/(rooms|config)$/, access: 'public' },
  { methods: GET, path: /^\/gallery\/rooms\/[^/]+\/artworks$/, access: 'public' },
  { methods: ALL, path: /^\/gallery(\/.*)?$/, access: CURATORS },

  // ── произведения ────────────────────────────────────────────────────
  { methods: GET, path: /^\/artworks(\/(random|filters|stats|[^/]+))?$/, access: 'public' },
  { methods: ['POST'], path: /^\/artworks\/upload$/, access: STAFF },
  { methods: ALL, path: /^\/artworks(\/.*)?$/, access: CURATORS },

  // ── карточка произведения: опубликованную читают все; черновики и правки — сотрудники; утверждение фрагментов и удаление — куратор;
  //    переходы по жизненному циклу проверяют роль по каждому переходу в сервисе (сотрудник — на проверку, куратор — утверждение и публикация) ──
  { methods: GET, path: /^\/artwork-cards\/public\/\d+$/, access: 'public' },
  { methods: ['POST'], path: /^\/artwork-cards\/\d+\/fragments\/\d+\/approve$/, access: CURATORS },
  { methods: ['DELETE'], path: /^\/artwork-cards\/\d+\/fragments\/\d+$/, access: CURATORS },
  { methods: ALL, path: /^\/artwork-cards(\/.*)?$/, access: STAFF },

  // ── коллекции, архив, настройки, статистика ─────────────────────────
  { methods: GET, path: /^\/collections(\/[^/]+)?$/, access: 'public' },
  { methods: ALL, path: /^\/collections(\/.*)?$/, access: CURATORS },
  { methods: ALL, path: /^\/archive(\/.*)?$/, access: CURATORS },
  { methods: GET, path: /^\/display-settings$/, access: 'public' },
  { methods: ALL, path: /^\/display-settings(\/.*)?$/, access: ADMIN },
  { methods: GET, path: /^\/tours$/, access: 'public' },
  { methods: GET, path: /^\/tours\/mine$/, access: GUIDES },
  { methods: GET, path: /^\/tours\/my-registrations$/, access: 'auth' },
  { methods: GET, path: /^\/tours\/\d+\/participants$/, access: GUIDES },
  { methods: ['POST'], path: /^\/tours$/, access: GUIDES },
  { methods: ['POST'], path: /^\/tours\/\d+\/status$/, access: GUIDES },
  { methods: ['PATCH'], path: /^\/tours\/\d+\/meeting$/, access: GUIDES },
  { methods: ['PATCH'], path: /^\/tours\/\d+\/details$/, access: GUIDES },
  { methods: ['PATCH'], path: /^\/tours\/\d+\/state$/, access: GUIDES },
  { methods: ['POST'], path: /^\/tours\/\d+\/register$/, access: 'auth' },
  { methods: ['POST'], path: /^\/tours\/\d+\/unregister$/, access: 'auth' },
  { methods: GET, path: /^\/tours\/\d+\/join$/, access: 'auth' },
  { methods: GET, path: /^\/tours\/\d+\/state$/, access: 'auth' },
  { methods: GET, path: /^\/stats\/(dashboard|overview)$/, access: STAFF },
  { methods: ['POST'], path: /^\/watermark\/(apply|verify)$/, access: STAFF },

  // ── аукционы ────────────────────────────────────────────────────────
  { methods: GET, path: /^\/auctions\/participant\/([^/]+)$/, access: BIDDERS, ownerGroup: 1 },
  { methods: ['POST'], path: /^\/auctions\/(bids|lots\/[^/]+\/bid)$/, access: BIDDERS },
  { methods: ['POST'], path: /^\/auctions(\/[^/]+\/lots)?$/, access: CURATORS },
  { methods: GET, path: /^\/auctions\/(transactions)$/, access: BIDDERS },
  { methods: GET, path: /^\/auctions(\/(stats|history|[^/]+(\/(lots|bids))?))?$/, access: 'public' },

  { methods: GET, path: /^\/legal(\/[a-z-]+)?$/, access: 'public' },   // правила аукциона, политика и согласие на обработку ПД

  // ── торги (новый движок, BIDDING_ENABLED): чтение лотов открыто, ставки и заявки — после входа, управление — куратор ──
  // identify: вошедший пользователь видит на лоте своё положение (лидирует ли он и какой у него максимум)
  { methods: GET, path: /^\/bidding\/(auctions(\/[^/]+)?|lots\/\d+(\/state)?)$/, access: 'public', identify: true },
  { methods: ['POST'], path: /^\/bidding\/(lots\/\d+\/bids|auctions\/[^/]+\/apply|me\/notifications\/read)$/, access: 'auth' },
  { methods: GET, path: /^\/bidding\/me\/(registrations|notifications)$/, access: 'auth' },
  { methods: ALL, path: /^\/bidding\/admin(\/.*)?$/, access: CURATORS },

  // ── ИИ: лёгкие запросы открыты (с лимитом), тяжёлые — после входа ───
  // RAG: вопрос задаёт кто угодно, но сотрудникам видны и закрытые документы — поэтому токен, если он есть, читается
  { methods: ['POST'], path: /^\/ai\/rag-query$/, access: 'public', identify: true },
  { methods: ['POST'], path: /^\/ai\/(chat|describe-artwork|similar-artworks|calculate-slots)$/, access: 'public' },
  { methods: GET, path: /^\/ai\/analysis\/[^/]+$/, access: 'public' },
  // База знаний RAG: пополняют сотрудники, убирает документы куратор или администратор
  { methods: ['POST'], path: /^\/ai\/process-pdf$/, access: STAFF },
  { methods: GET, path: /^\/ai\/rag\/documents$/, access: STAFF },
  { methods: ['DELETE'], path: /^\/ai\/rag\/documents\/[^/]+$/, access: CURATORS },
  { methods: ['POST'], path: /^\/ai\/analyze-image$/, access: 'auth' },
];

export function findRule(method: string, path: string): Rule | undefined {
  const m = method.toUpperCase();
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return RULES.find(r => r.methods.includes(m) && r.path.test(p));
}

export function defaultAccess(method: string): Access {
  return GET.includes(method.toUpperCase() as 'GET') ? 'auth' : ADMIN;
}

/** Что доступно с неснятым временным паролем: свой профиль (чтение) и смена пароля. */
export function allowedWhileChangingPassword(method: string, path: string): boolean {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  const m = method.toUpperCase();
  return (m === 'GET' && p === '/auth/me') || (m === 'PUT' && p === '/auth/me/password');
}

async function authenticate(req: Request): Promise<SessionUser | { error: string }> {
  const header = req.headers['authorization'];
  const token = typeof header === 'string' ? header.split(' ')[1] : undefined;
  if (!token) return { error: 'Access token required' };

  let payload: any;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    return { error: 'Invalid or expired token' };
  }

  // Роль берём из БД, а не из токена: смена роли и удаление пользователя действуют сразу.
  // До применения миграции 007 столбцов смены пароля нет — тогда запрос идёт без них.
  const result = await queryWithFallback(
    'SELECT user_id, email, username, role, must_change_password, password_changed_at FROM users WHERE user_id = $1',
    'SELECT user_id, email, username, role FROM users WHERE user_id = $1', [payload.userId]);
  const row = result.rows[0];
  if (!row) return { error: 'User not found' };
  // Пароль менялся (или сброшен администратором) после выдачи токена: войти нужно заново
  if (issuedBeforePasswordChange(payload.iat, row.password_changed_at)) return { error: 'Password was changed, sign in again' };
  return { user_id: row.user_id, email: row.email, username: row.username, role: row.role, must_change_password: !!row.must_change_password };
}

export async function accessControl(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.method === 'OPTIONS') return next();

  const rule = findRule(req.method, req.path);
  const access = rule ? rule.access : defaultAccess(req.method);
  if (access === 'public') {
    if (rule?.identify) {
      try {
        const session = await authenticate(req);
        // С неснятым временным паролем пользователь для публичных страниц остаётся гостем
        if (!('error' in session) && !session.must_change_password) (req as any).user = session;
      } catch (error) {
        console.error('[access] optional auth failed:', (error as Error).message);   // остаёмся гостем
      }
    }
    return next();
  }

  try {
    const session = await authenticate(req);
    if ('error' in session) {
      res.status(401).json({ error: session.error });
      return;
    }

    if (session.must_change_password && !allowedWhileChangingPassword(req.method, req.path)) {
      res.status(403).json({ error: 'Сначала смените временный пароль', code: 'password_change_required' });
      return;
    }

    const isRoleList = Array.isArray(access);
    if (isRoleList && !(access as readonly string[]).includes(session.role)) {
      res.status(403).json({ error: 'Недостаточно прав' });
      return;
    }

    if (rule?.ownerGroup && session.role !== 'admin') {
      const owner = rule.path.exec(req.path.replace(/\/+$/, ''))?.[rule.ownerGroup];
      if (owner !== String(session.user_id)) {
        res.status(403).json({ error: 'Недостаточно прав' });
        return;
      }
    }

    (req as any).user = session;
    next();
  } catch (error) {
    console.error('[access] auth check failed:', (error as Error).message);
    res.status(500).json({ error: 'Authorization check failed' });
  }
}
