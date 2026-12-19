import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock3, Headphones, Map as MapIcon, Search, Users, UserRound, ArrowRight, Building2, Image } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatTourDate, joinTour, listMyRegistrations, listTours, registerForTour, unregisterFromTour, type GuidedTour } from '../lib/guidedTours';

const ToursPage: React.FC = () => {
  const [tours, setTours] = useState<GuidedTour[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | number | null>(null);
  const [meeting, setMeeting] = useState<{id: string | number; url: string} | null>(null);
  const [registered, setRegistered] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [guide, setGuide] = useState('all');
  const [period, setPeriod] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);
  const guides = useMemo(() => Array.from(new Map((tours ?? []).map(t => [String(t.guide_id), t.guide_name])).entries()).sort((a, b) => a[1].localeCompare(b[1], 'ru')), [tours]);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('ru');
    const now = new Date();
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7).getTime();
    return (tours ?? []).filter(t => {
      const starts = new Date(t.starts_at).getTime();
      return (!term || [t.title, t.description, t.guide_name, t.museum_name, t.route_description, t.artwork_highlights].some(value => (value ?? '').toLocaleLowerCase('ru').includes(term))) &&
        (guide === 'all' || String(t.guide_id) === guide) &&
        (period === 'all' || (period === 'today' ? starts < todayEnd : starts < weekEnd)) &&
        (!availableOnly || (t.registered < t.capacity && starts > now.getTime()));
    });
  }, [tours, search, guide, period, availableOnly]);
  const load = async () => { try { setTours(await listTours()); if (localStorage.getItem('authToken')) setRegistered(await listMyRegistrations()); setError(''); } catch (e) { setError((e as Error).message); } };
  useEffect(() => { void load(); }, []);
  async function register(id: string | number) {
    if (!localStorage.getItem('authToken')) { setError('Для записи войдите в аккаунт.'); return; }
    setBusy(id); setError(''); setNotice('');
    try { await registerForTour(id); setNotice('Вы записаны. Галерея и голосовая связь доступны в карточке экскурсии.'); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }
  async function unregister(id: string | number) {
    setBusy(id); setError(''); setNotice(''); setMeeting(null);
    try { await unregisterFromTour(id); setNotice('Запись отменена.'); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }
  async function join(id: string | number) {
    if (!localStorage.getItem('authToken')) { setError('Для участия войдите в аккаунт.'); return; }
    setBusy(id); setError(''); setMeeting(null);
    try { const data = await joinTour(id); setMeeting({ id, url: data.meeting_url }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  }
  const control = 'w-full min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400';
  return <div className="min-h-screen bg-slate-50 pb-12">
    <section className="overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-900 text-white">
      <div className="relative mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 h-56 w-56 rounded-full border-[36px] border-white/5" />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100"><Headphones className="h-4 w-4" /> Галерея с экскурсоводом</span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Виртуальные экскурсии</h1>
          <p className="mt-3 text-sm leading-relaxed text-indigo-100 sm:text-base">Выберите экскурсию и исследуйте залы вместе с экскурсоводом. Для голосовой связи открывается отдельная встреча.</p>
        </div>
      </div>
    </section>
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section aria-label="Фильтры экскурсий" className="relative -mt-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
          <label className="min-w-0 text-xs font-medium text-slate-600">Поиск по экскурсии или экскурсоводу<span className="relative mt-1 block"><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><input className={`${control} pl-9`} value={search} onChange={e => setSearch(e.target.value)} placeholder="Название или тема" /></span></label>
          <label className="min-w-0 text-xs font-medium text-slate-600">Экскурсовод<select className={`${control} mt-1`} value={guide} onChange={e => setGuide(e.target.value)}><option value="all">Все экскурсоводы</option>{guides.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label className="min-w-0 text-xs font-medium text-slate-600">Дата<select className={`${control} mt-1`} value={period} onChange={e => setPeriod(e.target.value)}><option value="all">Все даты</option><option value="today">Сегодня</option><option value="week">Ближайшие 7 дней</option></select></label>
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={availableOnly} onChange={e => setAvailableOnly(e.target.checked)} className="h-4 w-4 accent-indigo-700" /> Есть места</label>
        </div>
      </section>
      {!localStorage.getItem('authToken') && <p className="mt-4 text-sm text-slate-600">Для записи потребуется <Link className="font-medium text-indigo-700 underline" to="/login">войти</Link>.</p>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      <div className="mb-4 mt-7 flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-xl font-semibold text-slate-900">Афиша экскурсий</h2><p className="mt-1 text-sm text-slate-500">Расписание и экскурсоводы</p></div>{tours !== null && <span className="text-sm text-slate-500">Найдено: {filtered.length}</span>}</div>
      {tours === null && !error ? <p className="py-8 text-sm text-slate-500">Загрузка экскурсий…</p> : tours?.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center"><MapIcon className="mx-auto h-9 w-9 text-indigo-300" /><p className="mt-3 font-medium text-slate-800">Экскурсий в расписании пока нет</p><p className="mt-1 text-sm text-slate-500">Здесь появятся экскурсии, опубликованные экскурсоводами.</p></div> : filtered.length === 0 && tours ? <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center"><p className="text-sm text-slate-600">По выбранным условиям экскурсий не найдено.</p><button type="button" className="mt-2 text-sm font-medium text-indigo-700 underline" onClick={() => { setSearch(''); setGuide('all'); setPeriod('all'); setAvailableOnly(false); }}>Сбросить фильтры</button></div> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {filtered.map((tour, index) => {
        const isRegistered = registered.includes(String(tour.id));
        const started = new Date(tour.starts_at).getTime() <= Date.now();
        const remaining = Math.max(0, tour.capacity - tour.registered);
        return <article key={tour.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className={`relative overflow-hidden px-5 py-5 text-white ${['bg-gradient-to-br from-indigo-700 to-violet-900', 'bg-gradient-to-br from-teal-700 to-slate-900', 'bg-gradient-to-br from-amber-700 to-rose-900'][index % 3]}`}>
            <div aria-hidden="true" className="absolute -right-4 -top-8 h-28 w-28 rounded-full border-[20px] border-white/10" />
            <div className="relative flex items-center justify-between gap-3"><span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium"><CalendarDays className="h-3.5 w-3.5" /> {formatTourDate(tour.starts_at)}</span><MapIcon className="h-6 w-6 text-white/70" /></div>
            <h3 className="relative mt-5 break-words text-xl font-semibold leading-tight">{tour.title}</h3>
          </div>
          <div className="flex flex-1 flex-col p-5"><p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">{tour.description || 'Виртуальная экскурсия по залам галереи.'}</p>
            {(tour.museum_name || tour.route_description || tour.artwork_highlights) && <dl className="mt-4 space-y-3 text-sm text-slate-600">
              {tour.museum_name && <div><dt className="flex items-center gap-1.5 font-medium text-slate-800"><Building2 className="h-4 w-4 text-indigo-500" /> Музей</dt><dd className="mt-1 whitespace-pre-wrap break-words">{tour.museum_name}</dd></div>}
              {tour.route_description && <div><dt className="flex items-center gap-1.5 font-medium text-slate-800"><MapIcon className="h-4 w-4 text-indigo-500" /> Маршрут</dt><dd className="mt-1 whitespace-pre-wrap break-words">{tour.route_description}</dd></div>}
              {tour.artwork_highlights && <div><dt className="flex items-center gap-1.5 font-medium text-slate-800"><Image className="h-4 w-4 text-indigo-500" /> Произведения</dt><dd className="mt-1 whitespace-pre-wrap break-words">{tour.artwork_highlights}</dd></div>}
            </dl>}
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <p className="flex items-center gap-2"><UserRound className="h-4 w-4 shrink-0 text-indigo-500" /><span className="break-words">{tour.guide_name}</span></p>
              <p className="flex items-center gap-2"><Clock3 className="h-4 w-4 shrink-0 text-indigo-500" /> {tour.duration_minutes} мин</p>
              <p className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0 text-indigo-500" /> {remaining > 0 ? `Свободно мест: ${remaining} из ${tour.capacity}` : 'Свободных мест нет'}</p>
            </div>
            <div className="mt-auto flex flex-wrap gap-2 pt-5">{isRegistered ? <><Link to={`/galleries?tour=${encodeURIComponent(tour.id)}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-700 px-4 text-sm font-medium text-white hover:bg-indigo-800">Войти в галерею <ArrowRight className="h-4 w-4" /></Link><button type="button" disabled={busy !== null} onClick={() => void join(tour.id)} className="min-h-10 rounded-lg border px-3 text-sm font-medium disabled:opacity-50">Голосовая связь</button><button type="button" disabled={busy !== null} onClick={() => void unregister(tour.id)} className="min-h-10 rounded-lg border px-3 text-sm font-medium disabled:opacity-50">Отменить запись</button></> : started ? <span className="text-sm text-slate-500">Запись завершена</span> : <button type="button" disabled={busy !== null || remaining === 0} onClick={() => void register(tour.id)} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-indigo-700 px-4 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50">Записаться <ArrowRight className="h-4 w-4" /></button>}</div>
            {meeting?.id === tour.id && <a className="mt-3 inline-block text-sm text-indigo-700 underline" href={meeting.url} target="_blank" rel="noopener noreferrer">Открыть встречу в новой вкладке</a>}
          </div>
        </article>;
      })}</div>}
    </div>
  </div>;
};
export default ToursPage;
