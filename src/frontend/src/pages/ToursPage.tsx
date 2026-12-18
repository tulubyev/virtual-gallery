import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatTourDate, joinTour, listMyRegistrations, listTours, registerForTour, unregisterFromTour, type GuidedTour } from '../lib/guidedTours';

const ToursPage: React.FC = () => {
  const [tours, setTours] = useState<GuidedTour[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | number | null>(null);
  const [meeting, setMeeting] = useState<{id: string | number; url: string} | null>(null);
  const [registered, setRegistered] = useState<string[]>([]);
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
  return <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
    <h1 className="text-3xl font-semibold text-gray-900">Виртуальные экскурсии</h1>
    <p className="mt-2 text-gray-600">Запишитесь на экскурсию и следуйте за экскурсоводом по залам. Голосовая связь открывается отдельно.</p>
    {!localStorage.getItem('authToken') && <p className="mt-3 text-sm text-gray-600">Для записи потребуется <Link className="text-indigo-700 underline" to="/login">войти</Link>.</p>}
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      {tours === null && !error ? <p>Загрузка экскурсий…</p> : tours?.length === 0 ? <p className="text-gray-600">Запланированных экскурсий пока нет.</p> : tours?.map(tour => <article key={tour.id} className="rounded-xl border bg-white p-5 shadow-sm">
        <p className="text-sm font-medium text-indigo-700">{formatTourDate(tour.starts_at)}</p>
        <h2 className="mt-2 text-xl font-semibold">{tour.title}</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{tour.description}</p>
        <p className="mt-4 text-sm text-gray-600">Экскурсовод: {tour.guide_name} · {tour.duration_minutes} мин · {tour.registered} из {tour.capacity} мест</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {registered.includes(String(tour.id)) ? <><Link to={`/galleries?tour=${encodeURIComponent(tour.id)}`} className="inline-flex min-h-10 items-center rounded-lg bg-indigo-700 px-4 text-sm font-medium text-white">Войти в галерею</Link><button type="button" disabled={busy !== null} onClick={() => void join(tour.id)} className="min-h-10 rounded-lg border px-4 text-sm font-medium disabled:opacity-50">Голосовая связь</button><button type="button" disabled={busy !== null} onClick={() => void unregister(tour.id)} className="min-h-10 rounded-lg border px-4 text-sm font-medium disabled:opacity-50">Отменить запись</button></> : new Date(tour.starts_at).getTime() <= Date.now() ? <span className="text-sm text-gray-600">Запись завершена</span> : <button type="button" disabled={busy !== null} onClick={() => void register(tour.id)} className="min-h-10 rounded-lg bg-indigo-700 px-4 text-sm font-medium text-white disabled:opacity-50">Записаться</button>}
        </div>
        {meeting?.id === tour.id && <a className="mt-3 inline-block text-sm text-indigo-700 underline" href={meeting.url} target="_blank" rel="noopener noreferrer">Открыть встречу в новой вкладке</a>}
      </article>)}
    </div>
  </main>;
};
export default ToursPage;
