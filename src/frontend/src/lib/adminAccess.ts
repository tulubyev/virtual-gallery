import { fetchWithAuth } from '../services/api';

/** Сервер определяет актуальную роль, сохранённый в браузере профиль не является проверкой прав. */
export async function verifyAdminAccess(): Promise<boolean> {
  if (!localStorage.getItem('authToken')) return false;
  try {
    const response = await fetchWithAuth('/api/auth/me');
    if (!response.ok) return false;
    const user = await response.json();
    return user?.role === 'admin' && !user?.must_change_password;
  } catch {
    return false;
  }
}
