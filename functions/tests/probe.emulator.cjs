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
  const { idToken } = await signup.json();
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
});
