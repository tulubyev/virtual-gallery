import express, { Request, Response } from 'express';
import pool from '../config/database';

const router = express.Router();
const publicFields = `t.id, t.title, t.description, t.starts_at, t.duration_minutes, t.capacity, t.status,
  t.guide_id, u.username AS guide_name, t.museum_name, t.route_description, t.artwork_highlights,
  (SELECT count(*)::int FROM guided_tour_registrations r WHERE r.tour_id = t.id) AS registered`;
const idValid = (id: string) => /^[1-9]\d{0,14}$/.test(id);
const validDetails = (data: any) => [['museum_name', 200], ['route_description', 3000], ['artwork_highlights', 3000]].every(([key, max]) => data[key] == null || (typeof data[key] === 'string' && data[key].length <= Number(max)));
const userOf = (req: Request) => (req as any).user as { user_id: number; role: string };

// Публичный список никогда не содержит ссылку на встречу или данные участников.
router.get('/', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT ${publicFields} FROM guided_tours t JOIN users u ON u.user_id = t.guide_id
      WHERE t.status = 'published' AND t.starts_at + (t.duration_minutes * interval '1 minute') > now()
      ORDER BY t.starts_at LIMIT 100`);
    res.json({ tours: result.rows });
  } catch { res.status(503).json({ error: 'Не удалось загрузить экскурсии.' }); }
});

router.get('/mine', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT ${publicFields} FROM guided_tours t JOIN users u ON u.user_id = t.guide_id
      WHERE t.guide_id = $1 ORDER BY t.starts_at DESC LIMIT 100`, [userOf(req).user_id]);
    res.json({ tours: result.rows });
  } catch { res.status(503).json({ error: 'Не удалось загрузить ваши экскурсии.' }); }
});

router.get('/my-registrations', async (req: Request, res: Response) => {
  try {
    const result = await pool.query(`SELECT r.tour_id FROM guided_tour_registrations r
      JOIN guided_tours t ON t.id=r.tour_id WHERE r.user_id=$1 AND t.status='published'`, [userOf(req).user_id]);
    res.set('Cache-Control', 'private, no-store').json({ ids: result.rows.map((r: any) => String(r.tour_id)) });
  } catch { res.status(503).json({ error: 'Не удалось загрузить ваши записи.' }); }
});

router.post('/', async (req: Request, res: Response) => {
  const { title, description, starts_at, duration_minutes, capacity, meeting_url, museum_name, route_description, artwork_highlights } = req.body || {};
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 180 ||
      (description != null && (typeof description !== 'string' || description.length > 5000)) ||
      !validDetails({ museum_name, route_description, artwork_highlights }) ||
      typeof starts_at !== 'string' || !Number.isFinite(Date.parse(starts_at)) || Date.parse(starts_at) <= Date.now() ||
      !Number.isInteger(duration_minutes) || duration_minutes < 10 || duration_minutes > 480 ||
      !Number.isInteger(capacity) || capacity < 1 || capacity > 500) {
    return res.status(400).json({ error: 'Проверьте название, дату, продолжительность и число мест.' });
  }
  let url: string | null = null;
  if (meeting_url) {
    try {
      if (typeof meeting_url !== 'string') throw new Error('url');
      const parsed = new URL(meeting_url);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.href.length > 2048) throw new Error('url');
      url = parsed.href;
    } catch { return res.status(400).json({ error: 'Укажите ссылку на встречу, начинающуюся с https://.' }); }
  }
  try {
    const result = await pool.query(`INSERT INTO guided_tours (guide_id, title, description, starts_at, duration_minutes, capacity, meeting_url, museum_name, route_description, artwork_highlights)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, status`,
      [userOf(req).user_id, title.trim(), (description || '').trim(), starts_at, duration_minutes, capacity, url, (museum_name || '').trim(), (route_description || '').trim(), (artwork_highlights || '').trim()]);
    res.status(201).json({ tour: result.rows[0] });
  } catch { res.status(503).json({ error: 'Не удалось сохранить экскурсию.' }); }
});

router.post('/:id/status', async (req: Request, res: Response) => {
  if (!idValid(req.params.id) || !['published', 'cancelled', 'completed'].includes(req.body?.status))
    return res.status(400).json({ error: 'Недопустимый статус.' });
  const { status } = req.body;
  try {
    const result = await pool.query(`UPDATE guided_tours SET status=$1, updated_at=now()
      WHERE id=$2 AND (guide_id=$3 OR $4='admin') AND
      (($1='published' AND status='draft' AND starts_at > now()) OR
       ($1='cancelled' AND status IN ('draft','published')) OR
       ($1='completed' AND status='published')) RETURNING id, status`,
      [status, req.params.id, userOf(req).user_id, userOf(req).role]);
    if (!result.rows.length) return res.status(404).json({ error: 'Экскурсия недоступна или её статус нельзя изменить.' });
    res.json({ tour: result.rows[0] });
  } catch { res.status(503).json({ error: 'Не удалось изменить статус.' }); }
});

router.patch('/:id/details', async (req: Request, res: Response) => {
  const { museum_name, route_description, artwork_highlights } = req.body || {};
  if (!idValid(req.params.id) || !validDetails({ museum_name, route_description, artwork_highlights }) ||
      [museum_name, route_description, artwork_highlights].some(value => typeof value !== 'string'))
    return res.status(400).json({ error: 'Проверьте описание музея, маршрута и произведений.' });
  try {
    const result = await pool.query(`UPDATE guided_tours SET museum_name=$1, route_description=$2, artwork_highlights=$3, updated_at=now()
      WHERE id=$4 AND (guide_id=$5 OR $6='admin') AND status IN ('draft','published') RETURNING id`,
      [museum_name.trim(), route_description.trim(), artwork_highlights.trim(), req.params.id, userOf(req).user_id, userOf(req).role]);
    if (!result.rows.length) return res.status(404).json({ error: 'Экскурсия недоступна.' });
    res.json({ saved: true });
  } catch { res.status(503).json({ error: 'Не удалось сохранить описание экскурсии.' }); }
});

router.patch('/:id/meeting', async (req: Request, res: Response) => {
  if (!idValid(req.params.id) || typeof req.body?.meeting_url !== 'string')
    return res.status(400).json({ error: 'Укажите ссылку на встречу.' });
  let url: URL;
  try {
    url = new URL(req.body.meeting_url);
    if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 2048) throw new Error('url');
  } catch { return res.status(400).json({ error: 'Укажите ссылку на встречу, начинающуюся с https://.' }); }
  try {
    const result = await pool.query(`UPDATE guided_tours SET meeting_url=$1, updated_at=now()
      WHERE id=$2 AND (guide_id=$3 OR $4='admin') AND status IN ('draft','published') RETURNING id`,
      [url.href, req.params.id, userOf(req).user_id, userOf(req).role]);
    if (!result.rows.length) return res.status(404).json({ error: 'Экскурсия недоступна.' });
    res.json({ saved: true });
  } catch { res.status(503).json({ error: 'Не удалось сохранить ссылку.' }); }
});

router.post('/:id/register', async (req: Request, res: Response) => {
  if (!idValid(req.params.id)) return res.status(400).json({ error: 'Неверный номер экскурсии.' });
  let client;
  try { client = await pool.connect(); }
  catch { return res.status(503).json({ error: 'Не удалось записаться.' }); }
  try {
    await client.query('BEGIN');
    const locked = await client.query(`SELECT id, capacity FROM guided_tours
      WHERE id=$1 AND status='published' AND starts_at > now() FOR UPDATE`, [req.params.id]);
    if (!locked.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Запись на экскурсию недоступна.' }); }
    const existing = await client.query('SELECT 1 FROM guided_tour_registrations WHERE tour_id=$1 AND user_id=$2', [req.params.id, userOf(req).user_id]);
    if (existing.rows.length) { await client.query('COMMIT'); return res.json({ registered: true }); }
    const count = await client.query('SELECT count(*)::int AS n FROM guided_tour_registrations WHERE tour_id=$1', [req.params.id]);
    if (count.rows[0].n >= locked.rows[0].capacity) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'Все места заняты.' }); }
    await client.query('INSERT INTO guided_tour_registrations (tour_id,user_id) VALUES ($1,$2)', [req.params.id, userOf(req).user_id]);
    await client.query('COMMIT');
    res.json({ registered: true });
  } catch { await client.query('ROLLBACK'); res.status(503).json({ error: 'Не удалось записаться.' }); }
  finally { client.release(); }
});

router.post('/:id/unregister', async (req: Request, res: Response) => {
  if (!idValid(req.params.id)) return res.status(400).json({ error: 'Неверный номер экскурсии.' });
  try {
    await pool.query('DELETE FROM guided_tour_registrations WHERE tour_id=$1 AND user_id=$2', [req.params.id, userOf(req).user_id]);
    res.json({ registered: false });
  } catch { res.status(503).json({ error: 'Не удалось отменить запись.' }); }
});

router.get('/:id/participants', async (req: Request, res: Response) => {
  if (!idValid(req.params.id)) return res.status(400).json({ error: 'Неверный номер экскурсии.' });
  try {
    const own = await pool.query('SELECT id FROM guided_tours WHERE id=$1 AND (guide_id=$2 OR $3=\'admin\')',
      [req.params.id, userOf(req).user_id, userOf(req).role]);
    if (!own.rows.length) return res.status(404).json({ error: 'Экскурсия не найдена.' });
    const result = await pool.query(`SELECT u.user_id, u.username, r.created_at FROM guided_tour_registrations r
      JOIN users u ON u.user_id=r.user_id WHERE r.tour_id=$1 ORDER BY r.created_at`, [req.params.id]);
    res.set('Cache-Control', 'private, no-store').json({ participants: result.rows });
  } catch { res.status(503).json({ error: 'Не удалось загрузить участников.' }); }
});

router.get('/:id/state', async (req: Request, res: Response) => {
  if (!idValid(req.params.id)) return res.status(400).json({ error: 'Неверный номер экскурсии.' });
  try {
    const result = await pool.query(`SELECT t.presenter_room_id, t.presenter_artwork_id, (t.guide_id=$2 OR $3='admin') AS is_guide
      FROM guided_tours t WHERE t.id=$1 AND t.status='published' AND
      (t.guide_id=$2 OR $3='admin' OR EXISTS (SELECT 1 FROM guided_tour_registrations r WHERE r.tour_id=t.id AND r.user_id=$2))`,
      [req.params.id, userOf(req).user_id, userOf(req).role]);
    if (!result.rows.length) return res.status(404).json({ error: 'Экскурсия недоступна.' });
    res.set('Cache-Control', 'private, no-store').json(result.rows[0]);
  } catch { res.status(503).json({ error: 'Не удалось получить состояние экскурсии.' }); }
});

router.patch('/:id/state', async (req: Request, res: Response) => {
  const room = req.body?.room_id;
  const artwork = req.body?.artwork_id ?? null;
  if (!idValid(req.params.id) || typeof room !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(room) ||
      (artwork !== null && (typeof artwork !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(artwork))))
    return res.status(400).json({ error: 'Неверный идентификатор зала.' });
  try {
    const result = await pool.query(`UPDATE guided_tours SET presenter_room_id=$1, presenter_artwork_id=$2, updated_at=now()
      WHERE id=$3 AND status='published' AND (guide_id=$4 OR $5='admin') RETURNING id`,
      [room, artwork, req.params.id, userOf(req).user_id, userOf(req).role]);
    if (!result.rows.length) return res.status(404).json({ error: 'Экскурсия недоступна.' });
    res.json({ saved: true });
  } catch { res.status(503).json({ error: 'Не удалось сохранить выбранный зал.' }); }
});

router.get('/:id/join', async (req: Request, res: Response) => {
  if (!idValid(req.params.id)) return res.status(400).json({ error: 'Неверный номер экскурсии.' });
  try {
    const result = await pool.query(`SELECT t.meeting_url FROM guided_tours t
      WHERE t.id=$1 AND t.status='published' AND (t.guide_id=$2 OR $3='admin' OR EXISTS
      (SELECT 1 FROM guided_tour_registrations r WHERE r.tour_id=t.id AND r.user_id=$2))`,
      [req.params.id, userOf(req).user_id, userOf(req).role]);
    if (!result.rows.length) return res.status(404).json({ error: 'Ссылка недоступна. Сначала запишитесь на экскурсию.' });
    if (!result.rows[0].meeting_url) return res.status(404).json({ error: 'Ссылка на встречу ещё не добавлена.' });
    res.set('Cache-Control', 'private, no-store').json({ meeting_url: result.rows[0].meeting_url });
  } catch { res.status(503).json({ error: 'Не удалось получить ссылку.' }); }
});

export = router;
