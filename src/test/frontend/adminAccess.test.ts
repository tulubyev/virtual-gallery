jest.mock('../../frontend/src/services/api', () => ({ fetchWithAuth: jest.fn() }));
import { fetchWithAuth } from '../../frontend/src/services/api';
import { verifyAdminAccess } from '../../frontend/src/lib/adminAccess';

const request = fetchWithAuth as jest.Mock;
beforeEach(() => {
  request.mockReset();
  (globalThis as any).localStorage = { getItem: () => 'token' };
});
afterEach(() => { delete (globalThis as any).localStorage; });

test('только подтверждённый сервером администратор получает доступ', async () => {
  for (const [user, allowed] of [
    [{ role: 'admin' }, true], [{ role: 'staff' }, false],
    [{ role: 'admin', must_change_password: true }, false], [null, false],
  ] as const) {
    request.mockResolvedValueOnce({ ok: true, json: async () => user });
    expect(await verifyAdminAccess()).toBe(allowed);
  }
  expect(request).toHaveBeenCalledWith('/api/auth/me');
});

test('нет токена, ошибка сервера или сети — доступ закрыт', async () => {
  (globalThis as any).localStorage = { getItem: () => null };
  expect(await verifyAdminAccess()).toBe(false);
  expect(request).not.toHaveBeenCalled();
  (globalThis as any).localStorage = { getItem: () => 'token' };
  request.mockResolvedValueOnce({ ok: false });
  expect(await verifyAdminAccess()).toBe(false);
  request.mockRejectedValueOnce(new Error('offline'));
  expect(await verifyAdminAccess()).toBe(false);
});
