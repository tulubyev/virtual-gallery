import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createTour, formatTourDate, joinTour, listMyTours, participantsForTour, setMeetingLink, setTourDetails, setTourStatus, type GuidedTour } from '../lib/guidedTours';

type Participant = { user_id: number; username: string; created_at: string };
const input = 'mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900';
const labels: Record<GuidedTour['status'], string> = { draft: 'Черновик', published: 'Опубликована', cancelled: 'Отменена', completed: 'Завершена' };
const TourGuidePanel: React.FC = () => {
  const [tours, setTours] = useState<GuidedTour[] | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [museum, setMuseum] = useState('');
  const [route, setRoute] = useState('');
  const [artworks, setArtworks] = useState('');
  const [editingDetails, setEditingDetails] = useState<string | number | null>(null);
  const [detailForm, setDetailForm] = useState({ museum_name: '', route_description: '', artwork_highlights: '' });
  const [date, setDate] = useState('');
  const [duration, setDuration] = useState('60');
  const [capacity, setCapacity] = useState('20');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [participants, setParticipants] = useState<{id: string | number; rows: Participant[]} | null>(null);
  const [meeting, setMeeting] = useState<{id: string | number; url: string} | null>(null);
  const [meetingEdit, setMeetingEdit] = useState<string | number | null>(null);
  const [newMeetingUrl, setNewMeetingUrl] = useState('');
  const load = async () => { try { setTours(await listMyTours()); setError(''); } catch (e) { setError((e as Error).message); } };
  useEffect(() => { void load(); }, []);
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await createTour({ title, description, museum_name: museum, route_description: route, artwork_highlights: artworks, starts_at: new Date(date).toISOString(), duration_minutes: Number(duration), capacity: Number(capacity), meeting_url: meetingUrl || null });
      setTitle(''); setDescription(''); setMuseum(''); setRoute(''); setArtworks(''); setDate(''); setMeetingUrl('');
      setMessage('Черновик сохранён. Проверьте его и опубликуйте.'); await load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function saveDetails(id: string | number) {
    setBusy(true); setError(''); setMessage('');
    try { await setTourDetails(id, detailForm); setEditingDetails(null); await load(); setMessage('Описание экскурсии сохранено.'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function change(tour: GuidedTour, status: string) {
    if (status === 'cancelled' && !window.confirm(`Отменить экскурсию «${tour.title}»?`)) return;
    setBusy(true); setError(''); setMessage('');
    try { await setTourStatus(tour.id, status); setMessage('Статус экскурсии изменён.'); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function showParticipants(id: string | number) {
    setBusy(true); setError('');
    try { const data = await participantsForTour(id); setParticipants({ id, rows: data.participants }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function showMeeting(id: string | number) {
    setBusy(true); setError(''); setMeeting(null);
    try { const data = await joinTour(id); setMeeting({ id, url: data.meeting_url }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function saveMeeting(id: string | number) {
    setBusy(true); setError(''); setMessage('');
    try { await setMeetingLink(id, newMeetingUrl); setMeetingEdit(null); setNewMeetingUrl(''); setMessage('Ссылка сохранена.'); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-semibold">Кабинет экскурсовода</h1><p className="mt-2 text-gray-600">Планируйте встречи и управляйте записью посетителей.</p></div><Link to="/tours" className="text-sm font-medium text-indigo-700 underline">Посмотреть афишу</Link></div>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <form onSubmit={create} className="space-y-4 rounded-xl border bg-white p-5">
        <h2 className="text-xl font-semibold">Новая экскурсия</h2>
        <label className="block text-sm">Название<input className={input} required maxLength={180} value={title} onChange={e => setTitle(e.target.value)} /></label>
        <label className="block text-sm">Описание<textarea className={input} rows={3} maxLength={5000} value={description} onChange={e => setDescription(e.target.value)} /></label>
        <label className="block text-sm">Музей или коллекция<input className={input} maxLength={200} value={museum} onChange={e => setMuseum(e.target.value)} /></label>
        <label className="block text-sm">Маршрут<textarea className={input} rows={2} maxLength={3000} value={route} onChange={e => setRoute(e.target.value)} placeholder="Какие залы и темы входят в экскурсию" /></label>
        <label className="block text-sm">Произведения<textarea className={input} rows={2} maxLength={3000} value={artworks} onChange={e => setArtworks(e.target.value)} placeholder="Какие произведения увидят участники" /></label>
        <label className="block text-sm">Дата и время<input className={input} type="datetime-local" required value={date} onChange={e => setDate(e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm">Длительность, мин<input className={input} type="number" min="10" max="480" required value={duration} onChange={e => setDuration(e.target.value)} /></label><label className="text-sm">Число мест<input className={input} type="number" min="1" max="500" required value={capacity} onChange={e => setCapacity(e.target.value)} /></label></div>
        <label className="block text-sm">Ссылка на голосовую связь (HTTPS)<input className={input} type="url" placeholder="https://…" value={meetingUrl} onChange={e => setMeetingUrl(e.target.value)} /><span className="mt-1 block text-xs text-gray-500">Используйте аудиовстречу без видео. Ссылку получат только записавшиеся участники.</span></label>
        <button disabled={busy} className="min-h-10 rounded-lg bg-indigo-700 px-4 text-sm font-medium text-white disabled:opacity-50">Сохранить черновик</button>
      </form>
      <section><h2 className="mb-3 text-xl font-semibold">Мои экскурсии</h2>
        {tours === null && !error ? <p>Загрузка…</p> : tours?.length === 0 ? <p className="rounded-xl border bg-white p-5 text-gray-600">Экскурсий пока нет. Создайте первую.</p> : <div className="space-y-3">{tours?.map(tour => <article key={tour.id} className="rounded-xl border bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">{tour.title}</h3><span className="rounded-full bg-gray-100 px-2 py-1 text-xs">{labels[tour.status]}</span></div>
          <p className="mt-1 text-sm text-gray-600">{formatTourDate(tour.starts_at)} · {tour.duration_minutes} мин · {tour.registered} из {tour.capacity} мест</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {tour.status === 'draft' && <button type="button" disabled={busy} onClick={() => void change(tour, 'published')} className="rounded-lg bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">Опубликовать</button>}
            {tour.status === 'published' && <><Link to={`/galleries?tour=${encodeURIComponent(tour.id)}`} className="rounded-lg bg-indigo-700 px-3 py-2 text-white">Вести экскурсию</Link><button type="button" disabled={busy} onClick={() => void showMeeting(tour.id)} className="rounded-lg border px-3 py-2">Голосовая связь</button><button type="button" disabled={busy} onClick={() => void showParticipants(tour.id)} className="rounded-lg border px-3 py-2">Участники</button><button type="button" disabled={busy} onClick={() => void change(tour, 'completed')} className="rounded-lg border px-3 py-2">Завершить</button></>}
            {(tour.status === 'draft' || tour.status === 'published') && <button type="button" disabled={busy} onClick={() => void change(tour, 'cancelled')} className="rounded-lg border px-3 py-2 text-red-700">Отменить</button>}
            {(tour.status === 'draft' || tour.status === 'published') && <button type="button" disabled={busy} onClick={() => { setEditingDetails(tour.id); setDetailForm({ museum_name: tour.museum_name || '', route_description: tour.route_description || '', artwork_highlights: tour.artwork_highlights || '' }); }} className="rounded-lg border px-3 py-2">Описание маршрута</button>}
            {(tour.status === 'draft' || tour.status === 'published') && <button type="button" disabled={busy} onClick={() => { setMeetingEdit(tour.id); setNewMeetingUrl(''); }} className="rounded-lg border px-3 py-2">Изменить ссылку</button>}
          </div>
          {editingDetails === tour.id && <form className="mt-3 space-y-2 border-t pt-3" onSubmit={e => { e.preventDefault(); void saveDetails(tour.id); }}>
            <label className="block text-sm">Музей или коллекция<input className={input} maxLength={200} value={detailForm.museum_name} onChange={e => setDetailForm({ ...detailForm, museum_name: e.target.value })} /></label>
            <label className="block text-sm">Маршрут<textarea className={input} rows={2} maxLength={3000} value={detailForm.route_description} onChange={e => setDetailForm({ ...detailForm, route_description: e.target.value })} /></label>
            <label className="block text-sm">Произведения<textarea className={input} rows={2} maxLength={3000} value={detailForm.artwork_highlights} onChange={e => setDetailForm({ ...detailForm, artwork_highlights: e.target.value })} /></label>
            <div className="flex flex-wrap gap-2"><button disabled={busy} className="rounded-lg bg-indigo-700 px-3 py-2 text-sm text-white">Сохранить</button><button type="button" onClick={() => setEditingDetails(null)} className="rounded-lg border px-3 py-2 text-sm">Отмена</button></div>
          </form>}
          {meetingEdit === tour.id && <form className="mt-3 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void saveMeeting(tour.id); }}><input aria-label="Новая ссылка на встречу" type="url" required value={newMeetingUrl} onChange={e => setNewMeetingUrl(e.target.value)} className="min-w-0 flex-1 rounded-lg border px-3 py-2" placeholder="https://…" /><button disabled={busy} className="rounded-lg bg-indigo-700 px-3 py-2 text-white">Сохранить</button></form>}
          {meeting?.id === tour.id && <a className="mt-3 inline-block text-sm text-indigo-700 underline" href={meeting.url} target="_blank" rel="noopener noreferrer">Открыть встречу</a>}
          {participants?.id === tour.id && <div className="mt-3 border-t pt-3 text-sm"><h4 className="font-medium">Записавшиеся</h4>{participants.rows.length ? <ul className="mt-2 space-y-1">{participants.rows.map(p => <li key={p.user_id}>{p.username}</li>)}</ul> : <p className="mt-2 text-gray-500">Записей пока нет.</p>}</div>}
        </article>)}</div>}
      </section>
    </div>
  </main>;
};
export default TourGuidePanel;
