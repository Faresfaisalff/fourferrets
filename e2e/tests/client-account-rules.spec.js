// Server rules for a client's own account (fake client only): a wrong password is refused without logging them
// out (400, not 401), deleting the account needs the right password, and a client cannot drop their address
// (it is printed on their contracts). Nothing is changed or deleted: every request here is refused.
const { test, expect } = require('@playwright/test');
const { loginAs } = require('../support/login');
const db = require('../support/db');

test('client account: wrong passwords are refused without a logout; the address stays required', async ({ page }) => {
  await loginAs(page, db.CLIENT);
  const call = (path, method, body) => page.evaluate(async ([path, method, body]) => {
    const { api } = await import('/js/core/api.js');
    try { return { ok: true, data: await api(path, { method, body }) }; } catch (e) { return { ok: false, status: e.status, field: e.field }; }
  }, [path, method, body]);

  const before = await call('/me/profile', 'GET');
  expect(before.ok).toBe(true);

  expect(await call('/me', 'DELETE', { password: 'Wrong-pass-123' })).toEqual({ ok: false, status: 400, field: 'password' });
  expect(await call('/me/password', 'PUT', { currentPassword: 'Wrong-pass-123', newPassword: 'NewPassw0rd!x' })).toEqual({ ok: false, status: 400, field: 'currentPassword' });
  const p = before.data;
  const noAddr = await call('/me/profile', 'PUT', { name: p.name, email: p.email, phone: p.phone || '0500000000', address: '' });
  expect(noAddr).toMatchObject({ ok: false, status: 400 });

  // still logged in, account still there, details unchanged
  const after = await call('/me/profile', 'GET');
  expect(after.ok).toBe(true);
  expect(after.data.address).toBe(p.address);
  await page.reload();
  await expect(page).not.toHaveURL(/#\/login/);
});
