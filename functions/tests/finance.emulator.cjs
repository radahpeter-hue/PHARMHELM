const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

test('atomic transfer, replay, conflict, competing spend and once-only expense evidence', async () => {
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-pharmhelm-backend');
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
  const db = getFirestore(initializeApp({ projectId: 'demo-pharmhelm-backend' }, 'finance-fixtures'));
  const signup = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `finance-${Date.now()}@example.invalid`, password: 'test-password-123', returnSecureToken: true }),
  });
  assert.equal(signup.status, 200);
  const { idToken, localId } = await signup.json();
  for (const collection of ['backend_idempotency', 'backend_source_claims', 'backend_financial_audit', 'backend_accounting_recognition']) {
    const direct = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-pharmhelm-backend/databases/(default)/documents/${collection}/forged`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ fields: { tenantId: { stringValue: 'finTenant' } } }),
    });
    assert.equal(direct.status, 403, `${collection}: ${await direct.text()}`);
  }
  await db.collection('staff').doc(localId).set({ tenantId: 'finTenant', status: 'active', active: true,
    role: 'Finance Officer', branch_id: 'Masaka', assigned_branches: [], secondaryRoles: [] });
  const account = (id, balanceUGX) => ({ id: `finTenant_${id}`, tenantId: 'finTenant', accountId: id, portfolioId: id, kind: 'petty_cash',
    currency: 'UGX', initialized: true, balanceUGX, openingBalanceUGX: balanceUGX,
    reconciliationReference: `OPEN_${id}`, scope: { kind: 'branch', branchId: 'Masaka' } });
  const from = db.collection('finance_payment_accounts').doc('finTenant_custom_source');
  const to = db.collection('finance_payment_accounts').doc('finTenant_custom_target');
  const portfolio = id => ({ id, tenantId: 'finTenant', currency: 'UGX', status: 'active',
    allowsTransfersOut: true, allowsTransfersIn: true, scope: { kind: 'branch', branchId: 'Masaka' } });
  await Promise.all([from.set(account('custom_source', 100)), to.set(account('custom_target', 0)),
    db.collection('finance_portfolios_v1').doc('finTenant__custom_source').set(portfolio('custom_source')),
    db.collection('finance_portfolios_v1').doc('finTenant__custom_target').set(portfolio('custom_target'))]);
  const url = 'http://127.0.0.1:5001/demo-pharmhelm-backend/us-central1/financeProbe';
  const invoke = (data) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ data }) });
  const transfer = { tenantId: 'finTenant', branchId: 'Masaka', key: 'transfer1', sourceRef: 'source1',
    sourceAccountId: 'custom_source', destinationAccountId: 'custom_target', amountUGX: 30,
    classification: 'internal_transfer', correlationId: 'test1' };
  const first = await invoke(transfer);
  assert.equal(first.status, 200, await first.clone().text());
  assert.equal((await first.json()).result.replayed, false);
  assert.equal((await from.get()).get('balanceUGX'), 70);
  assert.equal((await to.get()).get('balanceUGX'), 30);
  const repeat = await invoke(transfer);
  assert.equal(repeat.status, 200);
  assert.equal((await repeat.json()).result.replayed, true);
  assert.equal((await invoke({ ...transfer, amountUGX: 31 })).status, 409);
  assert.equal((await invoke({ ...transfer, key: 'otherkey' })).status, 409);
  const overspend = await invoke({ ...transfer, key: 'overspend', sourceRef: 'overspend', amountUGX: 100 });
  assert.equal((await overspend.json()).error.status, 'FAILED_PRECONDITION');
  const expense = { ...transfer, key: 'expense1', sourceRef: 'welfare1', amountUGX: 40,
    classification: 'expense_settlement', destinationAccountId: undefined };
  const spent = await invoke(expense);
  assert.equal(spent.status, 200, await spent.clone().text());
  assert.equal((await from.get()).get('balanceUGX'), 30);
  assert.equal((await invoke({ ...expense, key: 'expense2' })).status, 409);
  const rows = await db.collection('backend_accounting_recognition').get();
  assert.equal(rows.size, 1);
  assert.equal((await db.collection('backend_financial_audit').get()).size, 2);
  assert.equal((await db.collection('management_expenses').get()).size, 1);
  assert.equal((await db.collection('petty_cash_ledger').get()).size, 3);
  const registry = db.collection('finance_portfolios_v1').doc('finTenant__custom_source');
  await registry.update({ status: 'inactive' });
  const blocked = await invoke({ ...transfer, key: 'inactive', sourceRef: 'inactive', amountUGX: 1 });
  assert.equal((await blocked.json()).error.status, 'FAILED_PRECONDITION');
  assert.equal((await from.get()).get('balanceUGX'), 30);
  assert.equal((await db.collection('backend_financial_audit').get()).size, 2);
  await registry.update({ status: 'active' });
  const attempts = await Promise.all([invoke({ ...transfer, key: 'raceA', sourceRef: 'raceA', amountUGX: 25 }),
    invoke({ ...transfer, key: 'raceB', sourceRef: 'raceB', amountUGX: 25 })]);
  assert.equal(attempts.filter(x => x.status === 200).length, 1);
  assert.equal((await attempts.find(x => x.status !== 200).json()).error.status, 'FAILED_PRECONDITION');
  assert.equal((await from.get()).get('balanceUGX'), 5);
});
