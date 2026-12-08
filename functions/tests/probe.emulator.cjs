const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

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

  const testDb = getFirestore(initializeApp({ projectId: 'demo-pharmhelm-backend' }, 'synthetic-fixtures'));
  const staffRef = testDb.collection('staff').doc(localId);
  const fields = {
    tenantId: 'tenantA', status: 'active', active: true,
    role: 'Finance Officer', branch_id: 'Masaka',
    secondaryRoles: [], assigned_branches: [],
  };
  await staffRef.set(fields);
  const securityUrl = 'http://127.0.0.1:5001/demo-pharmhelm-backend/us-central1/securityProbe';
  const check = (data) => fetch(securityUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ data }),
  });
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 200);
  assert.equal((await check({ tenantId: 'tenantB', branchId: 'Masaka', operation: 'finance' })).status, 403);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Elsewhere', operation: 'finance' })).status, 403);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr' })).status, 403);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr', role: 'CEO' })).status, 400);
  await staffRef.update({ secondaryRoles: ['HR Manager'] });
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr' })).status, 200);
  await staffRef.update({ secondaryRoles: [] });
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'hr' })).status, 403);
  const realmRef = testDb.collection('role_realms_of_operation').doc('tenantA_custom_finance');
  await realmRef.set({ tenantId: 'tenantA', roleType: 'custom', roleName: 'Custom Finance', permissions: { finance: { accessLevel: 'view_functional' } } });
  await staffRef.update({ role: 'Custom Finance', roleRealmId: realmRef.id });
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 200);
  await realmRef.update({ permissions: { finance: { accessLevel: 'view' } } });
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 403);
  await staffRef.update({ role: 'Finance Officer', roleRealmId: '' });
  await staffRef.update({ active: false });
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 403);
  await staffRef.update({ active: true });
  for (let i = 0; i < 17; i++) assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 200);
  assert.equal((await check({ tenantId: 'tenantA', branchId: 'Masaka', operation: 'finance' })).status, 429);
});
