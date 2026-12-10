const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

test('Welfare funding, entitlement, approval, settlement, reversal and direct-write boundary', async () => {
  assert.equal(process.env.GCLOUD_PROJECT, 'demo-pharmhelm-backend');
  const db = getFirestore(initializeApp({ projectId: 'demo-pharmhelm-backend' }, 'welfare-fixtures'));
  const tenantId = `welfare${Date.now()}`, branchId = 'Masaka';
  const register = async (role) => {
    const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulator`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `${role.replace(/\W/g, '')}-${Date.now()}-${Math.random()}@example.invalid`, password: 'test-password-123', returnSecureToken: true }),
    });
    assert.equal(response.status, 200);
    const { idToken, localId } = await response.json();
    await db.collection('staff').doc(localId).set({ tenantId, branch_id: branchId, status: 'active', active: true,
      role, full_name: role, assigned_branches: [], secondaryRoles: [] });
    return { idToken, uid: localId };
  };
  const [maker, checker, employee, outsider] = await Promise.all([
    register('Finance Officer'), register('CEO'), register('Dispenser'), register('Cashier'),
  ]);
  const invoke = async (name, data, user = maker) => {
    const response = await fetch(`http://127.0.0.1:5001/demo-pharmhelm-backend/us-central1/${name}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${user.idToken}` } : {}) },
      body: JSON.stringify({ data: { tenantId, branchId, ...data } }),
    });
    return { status: response.status, data: await response.json() };
  };
  const account = (id, balanceUGX) => ({ id: `${tenantId}_${id}`, tenantId, accountId: id, portfolioId: id,
    currency: 'UGX', kind: 'petty_cash', initialized: true, balanceUGX, openingBalanceUGX: balanceUGX,
    reconciliationReference: `OPEN_${id}`, scope: { kind: 'organisation' } });
  const portfolio = id => ({ id, tenantId, currency: 'UGX', status: 'active', classification: id === 'custom_welfare' ? 'restricted_internal_fund' : 'cash_equivalent',
    allowsTransfersIn: true, allowsTransfersOut: true, scope: { kind: 'organisation' } });
  const source = db.collection('finance_payment_accounts').doc(`${tenantId}_custom_source`);
  const welfare = db.collection('finance_payment_accounts').doc(`${tenantId}_custom_welfare`);
  await Promise.all([source.set(account('custom_source', 2000000)), welfare.set(account('custom_welfare', 0)),
    db.collection('finance_portfolios_v1').doc(`${tenantId}__custom_source`).set(portfolio('custom_source')),
    db.collection('finance_portfolios_v1').doc(`${tenantId}__custom_welfare`).set(portfolio('custom_welfare'))]);
  assert.equal((await invoke('configureWelfarePolicy', { annualLimitUGX: 500000, status: 'active', key: 'policy1' }, checker)).status, 200);
  const posSale = async (method, id) => {
    const response = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-pharmhelm-backend/databases/(default)/documents/sales?documentId=${id}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${employee.idToken}` },
      body: JSON.stringify({ fields: { tenantId: { stringValue: tenantId }, branchId: { stringValue: branchId },
        status: { stringValue: 'completed' }, paymentMethod: { stringValue: method } } }),
    });
    return { status: response.status, body: await response.text() };
  };
  assert.equal((await posSale('cash', 'pos_cash_positive')).status, 200);
  assert.equal((await posSale('staff_welfare', 'pos_welfare_denied')).status, 403);
  const funding = { sourceAccountId: 'custom_source', destinationAccountId: 'custom_welfare', amountUGX: 1000000,
    reference: 'funding1', key: 'funding1' };
  const initial = await invoke('transferWelfare', funding);
  assert.equal(initial.status, 200, JSON.stringify(initial));
  assert.equal((await welfare.get()).get('balanceUGX'), 1000000);
  assert.equal((await invoke('transferWelfare', funding)).data.result.replayed, true);
  assert.equal((await welfare.get()).get('balanceUGX'), 1000000);
  assert.equal((await invoke('transferWelfare', { ...funding, amountUGX: 1 })).status, 409);
  assert.equal((await invoke('transferWelfare', { ...funding, key: 'outsider', reference: 'outsider' }, outsider)).status, 403);
  assert.equal((await invoke('transferWelfare', { ...funding, key: 'otherbranch', reference: 'otherbranch', branchId: 'Other' })).status, 403);
  assert.equal((await invoke('transferWelfare', { ...funding, key: 'otherTenant', reference: 'otherTenant', tenantId: 'otherTenant' })).status, 403);

  const prepare = async (requestId, amountUGX, employeeId = employee.uid) => {
    const r = await invoke('requestWelfareExpense', { requestId, employeeId, amountUGX, purpose: 'Medical support' });
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.equal((await invoke('approveWelfareExpense', { requestId })).status, 400); // maker cannot approve
    const approval = await invoke('approveWelfareExpense', { requestId }, checker);
    assert.equal(approval.status, 200, JSON.stringify(approval));
    return invoke('settleWelfareExpense', { requestId, key: requestId });
  };
  assert.equal((await prepare('requestA1', 200000)).status, 200);
  assert.equal((await welfare.get()).get('balanceUGX'), 800000);
  assert.equal((await prepare('requestA2', 350000)).status, 400);
  assert.equal((await welfare.get()).get('balanceUGX'), 800000);
  assert.equal((await prepare('requestA3', 300000)).status, 200);
  assert.equal((await welfare.get()).get('balanceUGX'), 500000);
  const otherEmployee = await register('Dispenser');
  assert.equal((await prepare('requestB1', 100000, otherEmployee.uid)).status, 200);
  assert.equal((await welfare.get()).get('balanceUGX'), 400000);
  const outgoing = await invoke('transferWelfare', { sourceAccountId: 'custom_welfare', destinationAccountId: 'custom_source',
    amountUGX: 100000, reference: 'outbound1', key: 'outbound1' });
  assert.equal(outgoing.status, 200, JSON.stringify(outgoing));
  assert.equal((await welfare.get()).get('balanceUGX'), 300000);
  const firstLedger = await db.collection('petty_cash_ledger').where('accountDocumentId', '==', welfare.id).get();
  const posted = firstLedger.docs.filter(row => row.get('tenantId') === tenantId);
  assert.equal(posted.length, 5);
  assert.equal(posted.reduce((sum, row) => sum + row.get('accountDeltaUGX'), 0), 300000);
  assert.equal((await db.collection('backend_financial_audit').where('tenantId', '==', tenantId).get()).size, 5);
  const expenses = await db.collection('management_expenses').where('tenantId', '==', tenantId).get();
  assert.equal(expenses.docs.filter(row => row.get('source') === 'welfare_settlement').reduce((sum, row) => sum + row.get('amount_ugx'), 0), 600000);
  const own = await invoke('getWelfareSnapshot', {}, employee);
  assert.equal(own.status, 200, JSON.stringify(own));
  assert.equal(own.data.result.remainingUGX, 0);
  assert.equal(own.data.result.settledUGX, 500000);
  assert.equal((await invoke('getWelfareSnapshot', { employeeId: otherEmployee.uid }, employee)).status, 403);
  const adminView = await invoke('getWelfareManagement', {}, checker);
  assert.equal(adminView.status, 200, JSON.stringify(adminView));
  assert.equal(adminView.data.result.settlements.filter(s => s.status === 'settled').reduce((n, s) => n + s.amountUGX, 0), 600000);
  const unauthenticated = await invoke('settleWelfareExpense', { requestId: 'requestA1', key: 'requestA1' }, null);
  assert.equal(unauthenticated.status, 401);
  assert.equal((await invoke('settleWelfareExpense', { requestId: 'requestA1', key: 'requestA1' })).data.result.replayed, true);
  // The generic financial primitive is exposed only in this emulator harness.
  // Even it must reject a Welfare source or destination without the adapter.
  const generic = { key: 'generic-bypass', sourceRef: 'generic-bypass', sourceAccountId: 'custom_welfare',
    amountUGX: 1, classification: 'expense_settlement', correlationId: 'generic-bypass' };
  assert.equal((await invoke('financeProbe', generic)).status, 403);
  assert.equal((await invoke('financeProbe', { ...generic, sourceAccountId: 'custom_source',
    destinationAccountId: 'custom_welfare', classification: 'internal_transfer', key: 'generic-funding' })).status, 403);
  assert.equal((await welfare.get()).get('balanceUGX'), 300000);
  const accountPatch = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-pharmhelm-backend/databases/(default)/documents/finance_payment_accounts/${tenantId}_custom_welfare?updateMask.fieldPaths=balanceUGX`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${checker.idToken}` },
    body: JSON.stringify({ fields: { balanceUGX: { integerValue: '1' } } }),
  });
  assert.equal(accountPatch.status, 403, await accountPatch.text());
  const forgedExpense = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-pharmhelm-backend/databases/(default)/documents/management_expenses?documentId=welfare_forged`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${checker.idToken}` },
    body: JSON.stringify({ fields: { tenantId: { stringValue: tenantId }, category: { stringValue: 'Miscellaneous' },
      amount: { integerValue: '1' }, status: { stringValue: 'paid' } } }),
  });
  assert.equal(forgedExpense.status, 403, await forgedExpense.text());

  for (const collection of ['backend_idempotency', 'backend_financial_audit', 'finance_welfare_policies_v1',
    'finance_welfare_employee_cycles_v1', 'finance_welfare_requests_v1', 'finance_welfare_settlements_v1', 'finance_welfare_transfers_v1']) {
    const direct = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-pharmhelm-backend/databases/(default)/documents/${collection}/forged`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${checker.idToken}` },
      body: JSON.stringify({ fields: { tenantId: { stringValue: tenantId } } }),
    });
    assert.equal(direct.status, 403, `${collection}: ${await direct.text()}`);
  }
  assert.equal((await db.collection('management_expenses').where('tenantId', '==', tenantId).get()).size, 3);
  const reverse = await invoke('reverseWelfareExpense', { requestId: 'requestB1', reason: 'Expense voided' }, checker);
  assert.equal(reverse.status, 200, JSON.stringify(reverse));
  assert.equal((await welfare.get()).get('balanceUGX'), 400000);
  assert.equal((await invoke('reverseWelfareExpense', { requestId: 'requestB1', reason: 'Expense voided' }, checker)).data.result.replayed, true);
  const adjustment = await db.collection('management_expenses').doc(`welfare_reversal_${(await db.collection('finance_welfare_requests_v1').where('requestId', '==', 'requestB1').get()).docs[0].id}`).get();
  assert.equal(adjustment.get('accountingClassification'), 'welfare_reversal');
  assert.equal((await db.collection('management_expenses').where('tenantId', '==', tenantId).get()).size, 4);
  assert.equal((await invoke('configureWelfarePolicy', { annualLimitUGX: 100000, status: 'active', key: 'policy2' }, checker)).status, 200);
  const reduced = await invoke('getWelfareSnapshot', {}, employee);
  assert.equal(reduced.status, 200);
  assert.equal(reduced.data.result.settledUGX, 500000);
  assert.equal(reduced.data.result.remainingUGX, 0);
  const bankId = `bank_${'a'.repeat(64)}`;
  const bank = db.collection('finance_payment_accounts').doc(`${tenantId}_${bankId}`);
  const mobile = db.collection('finance_payment_accounts').doc(`${tenantId}_system_mtn_mobile_money`);
  await Promise.all([bank.set({ ...account(bankId, 300000), kind: 'bank' }),
    mobile.set(account('system_mtn_mobile_money', 200000)),
    db.collection('finance_portfolios_v1').doc(`${tenantId}__${bankId}`).set(portfolio(bankId))]);
  assert.equal((await invoke('transferWelfare', { sourceAccountId: bankId, destinationAccountId: 'custom_welfare',
    amountUGX: 100000, reference: 'bank-fund', key: 'bank-fund' })).status, 200);
  assert.equal((await invoke('transferWelfare', { sourceAccountId: 'system_mtn_mobile_money', destinationAccountId: 'custom_welfare',
    amountUGX: 50000, reference: 'mobile-fund', key: 'mobile-fund' })).status, 200);
  assert.equal((await invoke('transferWelfare', { sourceAccountId: 'custom_welfare', destinationAccountId: bankId,
    amountUGX: 100000, reference: 'bank-return', key: 'bank-return' })).status, 200);
  assert.equal((await welfare.get()).get('balanceUGX'), 450000);
  assert.equal((await bank.get()).get('balanceUGX'), 300000);
  assert.equal((await mobile.get()).get('balanceUGX'), 150000);
  const workerC = await register('Dispenser');
  const approve = async (requestId, workerId, amountUGX) => {
    assert.equal((await invoke('requestWelfareExpense', { requestId, employeeId: workerId,
      amountUGX, purpose: 'Concurrent medical support' })).status, 200);
    assert.equal((await invoke('approveWelfareExpense', { requestId }, checker)).status, 200);
  };
  await approve('c-one', workerC.uid, 70000);
  await approve('c-two', workerC.uid, 70000);
  const entitlementRace = await Promise.all(['c-one', 'c-two'].map(requestId =>
    invoke('settleWelfareExpense', { requestId, key: requestId })));
  assert.deepEqual(entitlementRace.map(row => row.status).sort(), [200, 400]);
  assert.equal((await invoke('getWelfareSnapshot', { employeeId: workerC.uid }, checker)).data.result.settledUGX, 70000);
  assert.equal((await welfare.get()).get('balanceUGX'), 380000);
  assert.equal((await invoke('transferWelfare', { sourceAccountId: 'custom_welfare', destinationAccountId: 'custom_source',
    amountUGX: 280000, reference: 'drain-fund', key: 'drain-fund' })).status, 200);
  const [workerD, workerE] = await Promise.all([register('Dispenser'), register('Dispenser')]);
  await approve('d-one', workerD.uid, 70000);
  await approve('e-one', workerE.uid, 70000);
  const balanceRace = await Promise.all(['d-one', 'e-one'].map(requestId =>
    invoke('settleWelfareExpense', { requestId, key: requestId })));
  assert.deepEqual(balanceRace.map(row => row.status).sort(), [200, 400]);
  assert.equal((await welfare.get()).get('balanceUGX'), 30000);
  assert.equal((await invoke('requestWelfareExpense', { requestId: 'zero', employeeId: workerD.uid,
    amountUGX: 0, purpose: 'Invalid' })).status, 400);
  const workerF = await register('Dispenser');
  await approve('fund-shortfall', workerF.uid, 30001);
  assert.equal((await invoke('settleWelfareExpense', { requestId: 'fund-shortfall', key: 'fund-shortfall' })).status, 400);
  assert.equal((await welfare.get()).get('balanceUGX'), 30000);
  const previousYear = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kampala', year: 'numeric' }).format(new Date())) - 1;
  const cycleId = require('node:crypto').createHash('sha256').update(`${tenantId}\0${workerF.uid}\0${previousYear}`).digest('hex');
  await db.collection('finance_welfare_employee_cycles_v1').doc(cycleId).set({ tenantId, employeeId: workerF.uid,
    cycleYear: previousYear, annualLimitUGX: 500000, settledUGX: 200000 });
  const historical = await invoke('getWelfareSnapshot', { employeeId: workerF.uid, cycleYear: previousYear }, checker);
  assert.equal(historical.status, 200);
  assert.equal(historical.data.result.remainingUGX, 300000);
  assert.equal((await invoke('getWelfareSnapshot', { employeeId: workerF.uid }, checker)).data.result.remainingUGX, 100000);
  await approve('suspended-policy', workerF.uid, 1000);
  assert.equal((await invoke('configureWelfarePolicy', { annualLimitUGX: 100000, status: 'suspended', key: 'policy3' }, checker)).status, 200);
  assert.equal((await invoke('settleWelfareExpense', { requestId: 'suspended-policy', key: 'suspended-policy' })).status, 400);
  assert.equal((await welfare.get()).get('balanceUGX'), 30000);
});
