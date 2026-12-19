import { fetchWithAuth } from '../services/api';

export interface GuidedTour {
  id: string | number;
  title: string;
  description: string;
  starts_at: string;
  duration_minutes: number;
  capacity: number;
  registered: number;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  guide_id: number | string;
  guide_name: string;
  museum_name: string;
  route_description: string;
  artwork_highlights: string;
}

async function json(url: string, init?: RequestInit): Promise<any> {
  const response = await fetchWithAuth(url, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос.');
  return data;
}

export const listTours = async (): Promise<GuidedTour[]> => (await json('/api/tours')).tours;
export const listMyTours = async (): Promise<GuidedTour[]> => (await json('/api/tours/mine')).tours;
export const listMyRegistrations = async (): Promise<string[]> => (await json('/api/tours/my-registrations')).ids;
export const createTour = (data: object) => json('/api/tours', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
export const setTourStatus = (id: string | number, status: string) => json(`/api/tours/${encodeURIComponent(id)}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
export const setTourDetails = (id: string | number, details: { museum_name: string; route_description: string; artwork_highlights: string }) => json(`/api/tours/${encodeURIComponent(id)}/details`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details) });
export const setMeetingLink = (id: string | number, meeting_url: string) => json(`/api/tours/${encodeURIComponent(id)}/meeting`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meeting_url }) });
export const registerForTour = (id: string | number) => json(`/api/tours/${encodeURIComponent(id)}/register`, { method: 'POST' });
export const unregisterFromTour = (id: string | number) => json(`/api/tours/${encodeURIComponent(id)}/unregister`, { method: 'POST' });
export const joinTour = (id: string | number) => json(`/api/tours/${encodeURIComponent(id)}/join`);
export const participantsForTour = (id: string | number) => json(`/api/tours/${encodeURIComponent(id)}/participants`);
export const formatTourDate = (date: string) => new Date(date).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
