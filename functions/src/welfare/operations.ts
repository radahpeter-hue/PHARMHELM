import { createHash } from 'node:crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { resolveActor, authorizeBranch, authorizeOperation, requireChecker } from '../security/actor';
import { verifiedUid, hostedOperation } from '../security/callable';
import { exactObject, identifier } from '../security/validation';
import { adminDb } from '../infrastructure/admin';
import { postFinancial, WELFARE_ACCOUNT_ID } from '../finance/posting';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const yearNow = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kampala', year: 'numeric' }).format(new Date()));
const dateNow = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const money = (value: unknown) => {
  if (!Number.isSafeInteger(value) || (value as number) <= 0) throw new HttpsError('invalid-argument', 'Positive whole UGX amount required');
  return value as number;
};
const requiredText = (value: unknown, max = 200) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new HttpsError('invalid-argument', 'Required text is invalid');
  return value.trim();
};
const authFinance = async (db: Firestore, uid: string, tenantId: string, branchId: string) => db.runTransaction(async tx => {
  const actor = await resolveActor(tx, db, uid, tenantId);
  authorizeBranch(actor, branchId);
  await authorizeOperation(tx, db, actor, 'finance', ['owner', 'CEO', 'CEO / MD', 'Finance Head', 'Finance Officer', 'Accountant']);
  return actor;
});
const policyRef = (db: Firestore, tenantId: string) => db.collection('finance_welfare_policies_v1').doc(tenantId);
const cycleRef = (db: Firestore, tenantId: string, employeeId: string, year: number) => db.collection('finance_welfare_employee_cycles_v1').doc(hash(`${tenantId}\0${employeeId}\0${year}`));
const requestRef = (db: Firestore, tenantId: string, requestId: string) => db.collection('finance_welfare_requests_v1').doc(hash(`${tenantId}\0${requestId}`));
const activeEmployee = (data: FirebaseFirestore.DocumentData | undefined, tenantId: string, branchId: string) => {
  if (!data || data.tenantId !== tenantId || data.active !== true || data.status !== 'active' || data.is_duplicate ||
    data.branch_id !== branchId) throw new HttpsError('failed-precondition', 'Employee unavailable in this branch');
};
const activePolicy = (data: FirebaseFirestore.DocumentData | undefined, tenantId: string) => {
  if (!data || data.tenantId !== tenantId || data.status !== 'active' || !Number.isSafeInteger(data.annualLimitUGX) ||
    data.annualLimitUGX <= 0) throw new HttpsError('failed-precondition', 'Active Welfare policy required');
  return data.annualLimitUGX as number;
};

/** CEO sets one tenant-wide policy. Existing settled cycles and ledger rows are never rewritten. */
export const configureWelfarePolicy = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'annualLimitUGX', 'status', 'key']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId), key = identifier(input.key);
  const limit = money(input.annualLimitUGX);
  if (!['active', 'suspended'].includes(input.status as string)) throw new HttpsError('invalid-argument', 'Invalid policy status');
  const db = adminDb(), ref = policyRef(db, tenantId), history = db.collection('finance_welfare_policy_history_v1').doc(hash(`${tenantId}\0${key}`));
  return db.runTransaction(async tx => {
    const actor = await resolveActor(tx, db, uid, tenantId);
    authorizeBranch(actor, branchId);
    await authorizeOperation(tx, db, actor, 'finance', ['owner', 'CEO', 'CEO / MD']);
    const [prior, old] = await Promise.all([tx.get(history), tx.get(ref)]);
    if (prior.exists) {
      if (prior.get('annualLimitUGX') !== limit || prior.get('status') !== input.status) throw new HttpsError('already-exists', 'Policy key reused');
      return { revision: prior.get('revision') as number, replayed: true };
    }
    const revision = (old.exists ? Number(old.get('revision')) : 0) + 1;
    if (!Number.isSafeInteger(revision)) throw new HttpsError('failed-precondition', 'Invalid policy revision');
    const year = yearNow();
    const data = { tenantId, annualLimitUGX: limit, status: input.status, cycle: 'calendar_year', timezone: 'Africa/Kampala',
      cycleStart: `${year}-01-01`, cycleEnd: `${year}-12-31`,
      revision, updatedBy: uid, updatedAt: FieldValue.serverTimestamp() };
    tx.set(ref, data);
    tx.create(history, { ...data, key, previousLimitUGX: old.exists ? old.get('annualLimitUGX') : null });
    return { revision, replayed: false };
  });
});

/** Source or destination must be the canonical reconciled Welfare account. */
export const transferWelfare = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'sourceAccountId', 'destinationAccountId', 'amountUGX', 'reference', 'key']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId), key = identifier(input.key);
  const sourceAccountId = identifier(input.sourceAccountId), destinationAccountId = identifier(input.destinationAccountId);
  const amountUGX = money(input.amountUGX), reference = requiredText(input.reference, 100);
  if ((sourceAccountId === WELFARE_ACCOUNT_ID) === (destinationAccountId === WELFARE_ACCOUNT_ID))
    throw new HttpsError('invalid-argument', 'Exactly one Welfare endpoint required');
  const db = adminDb();
  await authFinance(db, uid, tenantId, branchId);
  return postFinancial(db, { uid, tenantId, branchId, operation: 'welfare_transfer', key, sourceRef: reference,
    sourceAccountId, destinationAccountId, amountUGX, classification: 'internal_transfer', correlationId: key }, async (tx, database) => {
    const welfare = await tx.get(database.collection('finance_portfolios_v1').doc(`${tenantId}__${WELFARE_ACCOUNT_ID}`));
    if (welfare.get('classification') !== 'restricted_internal_fund' || welfare.get('scope.kind') !== 'organisation')
      throw new HttpsError('failed-precondition', 'Registered Welfare portfolio required');
    return (writer, postingId) => writer.create(database.collection('finance_welfare_transfers_v1').doc(hash(`${tenantId}\0${reference}`)), {
      tenantId, branchId, sourceAccountId, destinationAccountId, amountUGX, reference, postingId, postedBy: uid,
      postedAt: FieldValue.serverTimestamp(), classification: 'internal_transfer' });
  });
});

/** Requesting does not move money or consume annual allowance. */
export const requestWelfareExpense = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'employeeId', 'amountUGX', 'purpose', 'supportingReference', 'requestId']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId);
  const employeeId = identifier(input.employeeId), requestId = identifier(input.requestId);
  const amountUGX = money(input.amountUGX), purpose = requiredText(input.purpose, 500);
  const supportingReference = input.supportingReference === undefined || input.supportingReference === '' ? '' : requiredText(input.supportingReference, 200);
  const db = adminDb(), ref = requestRef(db, tenantId, requestId);
  return db.runTransaction(async tx => {
    const actor = await resolveActor(tx, db, uid, tenantId);
    authorizeBranch(actor, branchId);
    await authorizeOperation(tx, db, actor, 'finance', ['owner', 'CEO', 'CEO / MD', 'Finance Head', 'Finance Officer', 'Accountant']);
    const [old, employee] = await Promise.all([tx.get(ref), tx.get(db.collection('staff').doc(employeeId))]);
    activeEmployee(employee.data(), tenantId, branchId);
    if (old.exists) {
      if (old.get('employeeId') !== employeeId || old.get('amountUGX') !== amountUGX || old.get('purpose') !== purpose || (old.get('supportingReference') || '') !== supportingReference || old.get('createdBy') !== uid)
        throw new HttpsError('already-exists', 'Request ID reused with different details');
      return { id: ref.id, status: old.get('status') as string, replayed: true };
    }
    tx.create(ref, { tenantId, branchId, employeeId, amountUGX, purpose, supportingReference, requestId, createdBy: uid,
      createdAt: FieldValue.serverTimestamp(), status: 'pending_approval' });
    return { id: ref.id, status: 'pending_approval', replayed: false };
  });
});

export const approveWelfareExpense = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'requestId']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId), requestId = identifier(input.requestId);
  const db = adminDb(), ref = requestRef(db, tenantId, requestId);
  return db.runTransaction(async tx => {
    const actor = await resolveActor(tx, db, uid, tenantId);
    authorizeBranch(actor, branchId);
    await authorizeOperation(tx, db, actor, 'finance', ['owner', 'CEO', 'CEO / MD', 'Finance Head', 'Finance Officer', 'Accountant']);
    const row = await tx.get(ref);
    if (!row.exists || row.get('tenantId') !== tenantId || row.get('branchId') !== branchId) throw new HttpsError('not-found', 'Request unavailable');
    if (row.get('status') === 'approved' && row.get('approvedBy') === uid) return { id: ref.id, replayed: true };
    requireChecker(row.get('createdBy') as string, actor, row.get('status') as string, 'pending_approval');
    tx.update(ref, { status: 'approved', approvedBy: uid, approvedAt: FieldValue.serverTimestamp() });
    return { id: ref.id, replayed: false };
  });
});

/** The only operation that spends Welfare cash and the employee's entitlement. */
export const settleWelfareExpense = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'requestId', 'key']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId);
  const requestId = identifier(input.requestId), key = identifier(input.key);
  const db = adminDb(), requestDocument = requestRef(db, tenantId, requestId);
  // Read only the request identity outside the transaction; every field, actor,
  // state and policy is revalidated in the posting transaction before any write.
  const initial = await requestDocument.get();
  if (!initial.exists || initial.get('tenantId') !== tenantId || initial.get('branchId') !== branchId)
    throw new HttpsError('not-found', 'Request unavailable');
  const employeeId = identifier(initial.get('employeeId'));
  const amountUGX = money(initial.get('amountUGX'));
  const year = yearNow(), cycle = cycleRef(db, tenantId, employeeId, year);
  return postFinancial(db, { uid, tenantId, branchId, operation: 'welfare_settlement', key,
    sourceRef: requestDocument.id, sourceAccountId: WELFARE_ACCOUNT_ID, amountUGX,
    classification: 'expense_settlement', correlationId: requestId }, async (tx, database) => {
    if (yearNow() !== year) throw new HttpsError('failed-precondition', 'Annual cycle changed; retry the settlement');
    const [fresh, employee, policy, counter, portfolio] = await Promise.all([
      tx.get(requestDocument), tx.get(database.collection('staff').doc(employeeId)), tx.get(policyRef(database, tenantId)),
      tx.get(cycle), tx.get(database.collection('finance_portfolios_v1').doc(`${tenantId}__${WELFARE_ACCOUNT_ID}`)),
    ]);
    if (!fresh.exists || fresh.get('tenantId') !== tenantId || fresh.get('branchId') !== branchId ||
      fresh.get('employeeId') !== employeeId || fresh.get('amountUGX') !== amountUGX || fresh.get('status') !== 'approved' ||
      fresh.get('createdBy') === fresh.get('approvedBy') || !fresh.get('approvedBy'))
      throw new HttpsError('failed-precondition', 'Approved Welfare request changed');
    activeEmployee(employee.data(), tenantId, branchId);
    const limit = activePolicy(policy.data(), tenantId);
    if (portfolio.get('classification') !== 'restricted_internal_fund' || portfolio.get('scope.kind') !== 'organisation')
      throw new HttpsError('failed-precondition', 'Registered Welfare portfolio required');
    const spent = counter.exists ? counter.get('settledUGX') : 0;
    if (!Number.isSafeInteger(spent) || spent < 0 || spent > Number.MAX_SAFE_INTEGER - amountUGX || spent + amountUGX > limit)
      throw new HttpsError('failed-precondition', 'Annual Welfare entitlement exceeded');
    const expense = database.collection('management_expenses').doc(`welfare_${requestDocument.id}`);
    const settlement = database.collection('finance_welfare_settlements_v1').doc(requestDocument.id);
    const [existingExpense, existingSettlement] = await Promise.all([tx.get(expense), tx.get(settlement)]);
    if (existingExpense.exists || existingSettlement.exists) throw new HttpsError('already-exists', 'Welfare already settled');
    return (writer, postingId) => {
      const now = FieldValue.serverTimestamp();
      writer.create(expense, { tenantId, branchId, employeeId, category: 'Staff Welfare', amount: amountUGX,
        amount_ugx: amountUGX, status: 'paid', paymentStatus: 'paid', accountingDate: dateNow(),
        source: 'welfare_settlement', purpose: fresh.get('purpose'), supportingReference: fresh.get('supportingReference') || '', requestId, postingId,
        createdBy: fresh.get('createdBy'), approvedBy: fresh.get('approvedBy'), issuedBy: uid,
        createdAt: now, issuedAt: now });
      writer.create(settlement, { tenantId, branchId, employeeId, cycleYear: year, amountUGX,
        requestId, expenseId: expense.id, postingId, settledBy: uid, settledAt: now, status: 'settled' });
      writer.set(cycle, { tenantId, employeeId, cycleYear: year, settledUGX: spent + amountUGX, annualLimitUGX: limit,
        lastTransactionRef: postingId, updatedAt: now });
      writer.update(requestDocument, { status: 'settled', settlementId: settlement.id, settledAt: now, settledBy: uid });
    };
  });
});

/** Corrections retain the original cycle and every original financial document. */
export const reverseWelfareExpense = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'requestId', 'reason']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId), requestId = identifier(input.requestId);
  const reason = requiredText(input.reason, 500), db = adminDb();
  const original = requestRef(db, tenantId, requestId), settlement = db.collection('finance_welfare_settlements_v1').doc(original.id);
  const correction = db.collection('finance_welfare_reversals_v1').doc(original.id);
  const account = db.collection('finance_payment_accounts').doc(`${tenantId}_${WELFARE_ACCOUNT_ID}`);
  const movement = db.collection('petty_cash_ledger').doc(`welfare_reversal_${original.id}`);
  return db.runTransaction(async tx => {
    const actor = await resolveActor(tx, db, uid, tenantId);
    authorizeBranch(actor, branchId);
    await authorizeOperation(tx, db, actor, 'finance', ['owner', 'CEO', 'CEO / MD', 'Finance Head', 'Finance Officer', 'Accountant']);
    const [old, record, reversed, balance] = await Promise.all([
      tx.get(original), tx.get(settlement), tx.get(correction), tx.get(account),
    ]);
    if (reversed.exists) {
      if (reversed.get('tenantId') !== tenantId || reversed.get('reason') !== reason) throw new HttpsError('already-exists', 'Reversal reference reused');
      return { reversalId: correction.id, replayed: true };
    }
    if (!old.exists || !record.exists || old.get('tenantId') !== tenantId || record.get('tenantId') !== tenantId ||
      record.get('branchId') !== branchId || record.get('status') !== 'settled' || old.get('status') !== 'settled')
      throw new HttpsError('failed-precondition', 'Settled request required');
    requireChecker(record.get('settledBy') as string, actor, record.get('status') as string, 'settled');
    const employeeId = identifier(record.get('employeeId'));
    const year = Number(record.get('cycleYear')), amountUGX = money(record.get('amountUGX'));
    const cycle = cycleRef(db, tenantId, employeeId, year);
    const expense = db.collection('management_expenses').doc(`welfare_${original.id}`);
    const adjustment = db.collection('management_expenses').doc(`welfare_reversal_${original.id}`);
    const [counter, expenseRow, priorMovement, priorAdjustment] = await Promise.all([tx.get(cycle), tx.get(expense), tx.get(movement), tx.get(adjustment)]);
    if (!counter.exists || !expenseRow.exists || priorMovement.exists || priorAdjustment.exists || counter.get('tenantId') !== tenantId ||
      expenseRow.get('postingId') !== record.get('postingId') || counter.get('settledUGX') < amountUGX ||
      balance.get('tenantId') !== tenantId || balance.get('accountId') !== WELFARE_ACCOUNT_ID ||
      !Number.isSafeInteger(balance.get('balanceUGX')) || !Number.isSafeInteger(balance.get('balanceUGX') + amountUGX))
      throw new HttpsError('failed-precondition', 'Welfare reversal evidence invalid');
    const now = FieldValue.serverTimestamp();
    tx.update(account, { balanceUGX: balance.get('balanceUGX') + amountUGX, lastPostingId: movement.id, updatedAt: now });
    tx.create(movement, { tenantId, branchId, accountDocumentId: account.id, amount: amountUGX, accountDeltaUGX: amountUGX,
      type: 'incoming', movementClass: 'expense_reversal', source: 'welfare_reversal',
      reference_number: requestId, postedBy: uid, date: dateNow(), createdAt: now, updatedAt: now });
    tx.update(cycle, { settledUGX: counter.get('settledUGX') - amountUGX, lastTransactionRef: movement.id, updatedAt: now });
    tx.update(expense, { reversedBy: uid, reversedAt: now, reversalId: correction.id });
    tx.create(adjustment, { tenantId, branchId, employeeId, category: 'Staff Welfare',
      accountingClassification: 'welfare_reversal', amount: amountUGX, amount_ugx: amountUGX,
      status: 'paid', source: 'welfare_reversal', accountingDate: dateNow(),
      originalExpenseId: expense.id, originalCycleYear: year, createdBy: uid,
      createdAt: now, purpose: reason });
    tx.update(settlement, { status: 'reversed', reversalId: correction.id, reversedAt: now });
    tx.update(original, { status: 'reversed', reversalId: correction.id });
    tx.create(correction, { tenantId, branchId, employeeId, cycleYear: year, amountUGX, requestId,
      originalPostingId: record.get('postingId'), movementId: movement.id, reason, reversedBy: uid, reversedAt: now });
    return { reversalId: correction.id, replayed: false };
  });
});

/** A caller can only see their own record unless currently authorized for Finance. */
export const getWelfareSnapshot = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'employeeId', 'cycleYear']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId);
  const employeeId = input.employeeId === undefined ? uid : identifier(input.employeeId);
  const cycleYear = input.cycleYear === undefined ? yearNow() : Number(input.cycleYear);
  if (!Number.isSafeInteger(cycleYear) || cycleYear < 2020 || cycleYear > yearNow()) throw new HttpsError('invalid-argument', 'Invalid cycle');
  const db = adminDb();
  await db.runTransaction(async tx => {
    const actor = await resolveActor(tx, db, uid, tenantId);
    authorizeBranch(actor, branchId);
    if (employeeId !== uid) await authorizeOperation(tx, db, actor, 'finance', ['owner', 'CEO', 'CEO / MD', 'Finance Head', 'Finance Officer', 'Accountant']);
    const employee = await tx.get(db.collection('staff').doc(employeeId));
    activeEmployee(employee.data(), tenantId, branchId);
  });
  const [policy, counter, account, settlements] = await Promise.all([
    policyRef(db, tenantId).get(), cycleRef(db, tenantId, employeeId, cycleYear).get(),
    db.collection('finance_payment_accounts').doc(`${tenantId}_${WELFARE_ACCOUNT_ID}`).get(),
    db.collection('finance_welfare_settlements_v1').where('tenantId', '==', tenantId).where('employeeId', '==', employeeId).get(),
  ]);
  const limit = cycleYear === yearNow() ?
    policy.exists && policy.get('tenantId') === tenantId && Number.isSafeInteger(policy.get('annualLimitUGX')) ? policy.get('annualLimitUGX') as number : 0 :
    counter.exists && Number.isSafeInteger(counter.get('annualLimitUGX')) ? counter.get('annualLimitUGX') as number : 0;
  const spent = counter.exists ? Number(counter.get('settledUGX')) : 0;
  const history = settlements.docs.filter(row => row.get('cycleYear') === cycleYear).map(row => ({
    id: row.id, amountUGX: row.get('amountUGX') as number, status: row.get('status') as string,
    requestId: row.get('requestId') as string }));
  return { employeeId, cycleYear, annualLimitUGX: limit, settledUGX: spent,
    remainingUGX: Math.max(0, limit - spent), welfareBalanceUGX: account.exists && account.get('initialized') === true ? account.get('balanceUGX') as number : null,
    policyStatus: policy.get('status') as string, history };
});

/** A bounded management view; clients cannot read backend-owned records directly. */
export const getWelfareManagement = hostedOperation(async request => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId']);
  const tenantId = identifier(input.tenantId), branchId = identifier(input.branchId);
  const db = adminDb();
  const actor = await authFinance(db, uid, tenantId, branchId);
  const global = [actor.role, ...actor.secondaryRoles].some(role => ['owner', 'CEO', 'CEO / MD'].includes(role));
  const [policy, policyHistory, account, employees, accounts, requests, transfers, settlements, reversals, ledger] = await Promise.all([
    policyRef(db, tenantId).get(), db.collection('finance_welfare_policy_history_v1').where('tenantId', '==', tenantId).get(),
    db.collection('finance_payment_accounts').doc(`${tenantId}_${WELFARE_ACCOUNT_ID}`).get(),
    db.collection('staff').where('tenantId', '==', tenantId).get(),
    db.collection('finance_payment_accounts').where('tenantId', '==', tenantId).get(),
    db.collection('finance_welfare_requests_v1').where('tenantId', '==', tenantId).get(),
    db.collection('finance_welfare_transfers_v1').where('tenantId', '==', tenantId).get(),
    db.collection('finance_welfare_settlements_v1').where('tenantId', '==', tenantId).get(),
    db.collection('finance_welfare_reversals_v1').where('tenantId', '==', tenantId).get(),
    db.collection('petty_cash_ledger').where('accountDocumentId', '==', `${tenantId}_${WELFARE_ACCOUNT_ID}`).get(),
  ]);
  const currentYear = yearNow();
  const staff = employees.docs.filter(row => row.get('active') === true && row.get('status') === 'active' && !row.get('is_duplicate')
    && (global || row.get('branch_id') === branchId));
  const cycles = await Promise.all(staff.map(row => cycleRef(db, tenantId, row.id, currentYear).get()));
  const limit = policy.exists && Number.isSafeInteger(policy.get('annualLimitUGX')) ? policy.get('annualLimitUGX') as number : 0;
  return {
    year: currentYear, policy: policy.exists ? { annualLimitUGX: limit, status: policy.get('status') as string,
      revision: policy.get('revision') as number, cycleStart: policy.get('cycleStart') as string, cycleEnd: policy.get('cycleEnd') as string,
      updatedBy: policy.get('updatedBy') as string } : null,
    policyHistory: policyHistory.docs.map(row => ({ revision: row.get('revision') as number, annualLimitUGX: row.get('annualLimitUGX') as number,
      status: row.get('status') as string, updatedBy: row.get('updatedBy') as string,
      updatedAt: row.get('updatedAt')?.toDate()?.toISOString() as string || '' })).sort((a,b) => b.revision - a.revision),
    account: account.exists && account.get('initialized') === true ? { accountId: WELFARE_ACCOUNT_ID,
      balanceUGX: account.get('balanceUGX') as number, openingBalanceUGX: account.get('openingBalanceUGX') as number } : null,
    accounts: accounts.docs.filter(row => row.get('initialized') === true && row.get('accountId') !== WELFARE_ACCOUNT_ID
      && (global || row.get('scope.kind') === 'organisation' || row.get('scope.branchId') === branchId))
      .map(row => ({ id: row.get('accountId') as string, name: row.get('name') as string,
        balanceUGX: row.get('balanceUGX') as number, branchId: row.get('scope.branchId') as string || '' })),
    employees: staff.map((row, i) => ({ id: row.id, name: String(row.get('full_name') || row.get('name') || row.id),
      branchId: row.get('branch_id') as string, settledUGX: cycles[i].exists ? cycles[i].get('settledUGX') as number : 0,
      remainingUGX: Math.max(0, limit - (cycles[i].exists ? cycles[i].get('settledUGX') as number : 0)) })),
    requests: requests.docs.filter(row => global || row.get('branchId') === branchId).map(row => ({ id: row.get('requestId') as string, employeeId: row.get('employeeId') as string,
      branchId: row.get('branchId') as string, amountUGX: row.get('amountUGX') as number,
      purpose: row.get('purpose') as string, status: row.get('status') as string })),
    transfers: transfers.docs.map(row => ({ id: row.id, sourceAccountId: row.get('sourceAccountId') as string,
      destinationAccountId: row.get('destinationAccountId') as string, amountUGX: row.get('amountUGX') as number,
      reference: row.get('reference') as string })),
    settlements: settlements.docs.filter(row => global || row.get('branchId') === branchId).map(row => ({ id: row.id, employeeId: row.get('employeeId') as string,
      amountUGX: row.get('amountUGX') as number, cycleYear: row.get('cycleYear') as number, status: row.get('status') as string,
      requestId: row.get('requestId') as string })),
    reversals: reversals.docs.map(row => ({ id: row.id, amountUGX: row.get('amountUGX') as number })),
    ledger: ledger.docs.filter(row => row.get('tenantId') === tenantId).map(row => ({ id: row.id,
      amountUGX: row.get('amount') as number, deltaUGX: row.get('accountDeltaUGX') as number,
      type: row.get('movementClass') as string, reference: row.get('reference_number') as string,
      date: row.get('date') as string || '', postedBy: row.get('postedBy') as string })),
  };
});
