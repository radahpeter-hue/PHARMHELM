const { test } = require('node:test');
const assert = require('node:assert/strict');

test('authenticated callable reaches Admin Firestore emulator; unauthenticated and invalid input fail', async () => {
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-pharmhelm-backend');
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST);
  assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST);
  const email = `probe-${Date.now()}@example.invalid`;
  const signup = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'test-password-123', returnSecureToken: true }),
  });
  assert.equal(signup.status, 200);
  const { idToken, localId } = await signup.json();
  const url = 'http://127.0.0.1:5001/demo-pharmhelm-backend/us-central1/backendProbe';
  const invoke = (data, token) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ data }),
  });
  const unauthenticated = await invoke({});
  assert.equal(unauthenticated.status, 401);
  const malformed = await invoke({ arbitrary: true }, idToken);
  assert.equal(malformed.status, 400);
  const valid = await invoke({}, idToken);
  assert.equal(valid.status, 200, JSON.stringify(await valid.clone().json()));
  assert.deepEqual(await valid.json(), { result: { ok: true, version: 1 } });

  const staffUrl = `http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-pharmhelm-backend/databases/(default)/documents/staff/${localId}`;
  const fields = {
    tenantId: { stringValue: 'tenantA' }, status: { stringValue: 'active' }, active: { booleanValue: true },
    role: { stringValue: 'Finance Officer' }, branch_id: { stringValue: 'Masaka' },
    secondaryRoles: { arrayValue: { values: [] } }, assigned_branches: { arrayValue: { values: [] } },
  };
  const seed = await fetch(staffUrl, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  assert.equal(seed.status, 200, await seed.text());
  const securityUrl = 'http://127.0.0.1:5001/demo-pharmhelm-backend/us-central1/securityProbe';
  const check = (data) => fetch(securityUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ data }),
  });
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 200);
  assert.equal((await check({ tenantId: 'tenantB', branchId: 'Masaka', operation: 'finance' })).status, 403);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Elsewhere', operation: 'finance' })).status, 403);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr' })).status, 403);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr', role: 'CEO' })).status, 400);
  const secondary = await fetch(staffUrl, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { ...fields, secondaryRoles: { arrayValue: { values: [{ stringValue: 'HR Manager' }] } } } }) });
  assert.equal(secondary.status, 200);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr' })).status, 200);
  const revokeSecondary = await fetch(staffUrl, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  assert.equal(revokeSecondary.status, 200);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr' })).status, 403);
  const disable = await fetch(staffUrl, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { ...fields, active: { booleanValue: false } } }) });
  assert.equal(disable.status, 200);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 403);
  const enable = await fetch(staffUrl, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  assert.equal(enable.status, 200);
  for (let i = 0; i < 18; i++) assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 200);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 429);
});
