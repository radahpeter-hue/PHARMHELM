import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminDb } from './infrastructure/admin';
import { resolveActor, authorizeBranch, authorizeOperation } from './security/actor';
import { exactObject, identifier } from './security/validation';
import { verifiedUid } from './security/callable';
import { readRateLimit, stageRateLimit } from './security/rateLimit';
import { postFinancial } from './finance/posting';
import { FieldValue } from 'firebase-admin/firestore';
export { configureWelfarePolicy, transferWelfare, requestWelfareExpense, approveWelfareExpense,
  settleWelfareExpense, reverseWelfareExpense, getWelfareSnapshot, getWelfareManagement } from './welfare/operations';

/** Probe only. No business writes or tenant data are exposed by this endpoint. */
export const backendProbe = process.env.FUNCTIONS_EMULATOR === 'true' ? onCall({ region: 'us-central1', enforceAppCheck: false }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentication required');
  if (request.data == null || typeof request.data !== 'object' || Array.isArray(request.data) || Object.keys(request.data).length !== 0) {
    throw new HttpsError('invalid-argument', 'Probe takes no parameters');
  }
  try {
    // A fixed, absent document proves that Admin SDK is connected without reading user data.
    await adminDb().doc('backend_probe_connectivity/probe').get();
    return { ok: true, version: 1 };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (process.env.FUNCTIONS_EMULATOR === 'true') console.error('Probe emulator failure', error);
    throw new HttpsError('unavailable', 'Backend connectivity unavailable');
  }
}) : undefined;

/** Emulator-only posting harness. No arbitrary posting callable exists in hosted exports. */
export const financeProbe = process.env.FUNCTIONS_EMULATOR === 'true' ? onCall({ region: 'us-central1', enforceAppCheck: false }, async (request) => {
  const uid = await verifiedUid(request);
  const data = exactObject(request.data, ['tenantId', 'branchId', 'key', 'sourceRef', 'sourceAccountId', 'destinationAccountId', 'amountUGX', 'classification', 'correlationId']);
  const tenantId = identifier(data.tenantId);
  const branchId = identifier(data.branchId);
  const key = identifier(data.key);
  const sourceRef = identifier(data.sourceRef);
  const sourceAccountId = identifier(data.sourceAccountId);
  const destinationAccountId = data.destinationAccountId === undefined ? undefined : identifier(data.destinationAccountId);
  const classification = data.classification;
  if (classification !== 'internal_transfer' && classification !== 'expense_settlement') throw new HttpsError('invalid-argument', 'Invalid classification');
  if (typeof data.amountUGX !== 'number' || typeof data.correlationId !== 'string') throw new HttpsError('invalid-argument', 'Invalid posting');
  return postFinancial(adminDb(), { uid, tenantId, branchId, operation: 'emulator_finance_probe', key,
    sourceRef, sourceAccountId, destinationAccountId, amountUGX: data.amountUGX, classification, correlationId: data.correlationId },
  classification === 'expense_settlement' ? async (tx, db, posting) => {
    const expense = db.collection('management_expenses').doc(`backend_probe_${sourceRef}`);
    if ((await tx.get(expense)).exists) throw new HttpsError('already-exists', 'Posting already exists');
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const part = (name: string) => parts.find(item => item.type === name)?.value;
    const accountingDate = `${part('year')}-${part('month')}-${part('day')}`;
    return (writer, postingId) => writer.create(expense, { tenantId, branchId, amount_ugx: posting.amountUGX,
      category: 'Staff Welfare', status: 'paid', sourceRef, postingId, accountingDate, createdAt: FieldValue.serverTimestamp() });
  } : undefined);
}) : undefined;

/** Emulator-only security boundary exercise; never deployed. */
export const securityProbe = process.env.FUNCTIONS_EMULATOR === 'true' ? onCall({ region: 'us-central1', enforceAppCheck: false }, async (request) => {
  const uid = await verifiedUid(request);
  const input = exactObject(request.data, ['tenantId', 'branchId', 'operation']);
  const tenantId = identifier(input.tenantId);
  const branchId = identifier(input.branchId);
  if (input.operation !== 'finance' && input.operation !== 'hr') throw new HttpsError('invalid-argument', 'Invalid operation');
  const operation = input.operation;
  const database = adminDb();
  return database.runTransaction(async tx => {
    const actor = await resolveActor(tx, database, uid, tenantId);
    const rate = await readRateLimit(tx, database, uid, 'securityprobe', 20);
    authorizeBranch(actor, branchId);
    await authorizeOperation(tx, database, actor, operation, operation === 'finance' ? ['Finance Head', 'Finance Officer', 'Accountant', 'CEO'] : ['HR Head', 'HR Manager', 'CEO']);
    stageRateLimit(tx, rate);
    return { allowed: true };
  });
}) : undefined;
