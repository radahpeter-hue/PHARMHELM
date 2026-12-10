import { createHash } from 'node:crypto';
import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { resolveActor, authorizeBranch, authorizeOperation } from '../security/actor';
import { identifier } from '../security/validation';

type Classification = 'internal_transfer' | 'expense_settlement';
type BusinessStage = (tx: Transaction, postingId: string) => void;
type BusinessPrepare = (tx: Transaction, db: Firestore, request: Posting) => Promise<BusinessStage>;
export type Posting = Readonly<{
  uid: string; tenantId: string; branchId: string; operation: string; key: string; sourceRef: string;
  sourceAccountId: string; destinationAccountId?: string; amountUGX: number; classification: Classification;
  correlationId: string;
}>;
export const WELFARE_ACCOUNT_ID = 'custom_welfare';
export type PostingResult = { postingId: string; ledgerIds: string[]; replayed: boolean };
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const businessDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** Internal transaction primitive only. Operation-specific services supply validated intent. */
export async function postFinancial(db: Firestore, request: Posting, prepareBusiness?: BusinessPrepare): Promise<PostingResult> {
  const { uid, tenantId, branchId, operation, key, sourceRef, sourceAccountId, destinationAccountId, amountUGX, classification } = request;
  [uid, tenantId, branchId, operation, key, sourceRef, sourceAccountId].forEach(identifier);
  if (destinationAccountId) identifier(destinationAccountId);
  if (!Number.isSafeInteger(amountUGX) || amountUGX <= 0 ||
    !['internal_transfer', 'expense_settlement'].includes(classification) ||
    (classification === 'internal_transfer') !== Boolean(destinationAccountId) ||
    destinationAccountId === sourceAccountId || request.correlationId.length > 128) {
    throw new HttpsError('invalid-argument', 'Invalid posting');
  }
  const identity = digest(`${tenantId}\0${operation}\0${uid}\0${key}`);
  const payloadHash = digest(JSON.stringify({ tenantId, branchId, operation, sourceRef, sourceAccountId, destinationAccountId, amountUGX, classification }));
  const postingId = `backend_${identity}`;
  const recordRef = db.collection('backend_idempotency').doc(identity);
  const sourceClaim = db.collection('backend_source_claims').doc(digest(`${tenantId}\0${operation}\0${sourceRef}`));
  const fromRef = db.collection('finance_payment_accounts').doc(`${tenantId}_${sourceAccountId}`);
  const toRef = destinationAccountId ? db.collection('finance_payment_accounts').doc(`${tenantId}_${destinationAccountId}`) : undefined;
  const sourceLedger = db.collection('petty_cash_ledger');
  const bankLedger = db.collection('banking_records');
  return db.runTransaction(async (tx: Transaction) => {
    const actor = await resolveActor(tx, db, uid, tenantId);
    authorizeBranch(actor, branchId);
    await authorizeOperation(tx, db, actor, 'finance', ['Finance Head', 'Finance Officer', 'Accountant', 'CEO']);
    const prior = await tx.get(recordRef);
    if (prior.exists) {
      if (prior.get('payloadHash') !== payloadHash) throw new HttpsError('already-exists', 'Request key reused with different details');
      return { ...(prior.get('result') as Omit<PostingResult, 'replayed'>), replayed: true };
    }
    const registry = (id: string) => /^(custom_[A-Za-z0-9_-]+|bank_[a-f0-9]{64})$/.test(id)
      ? db.collection('finance_portfolios_v1').doc(`${tenantId}__${id}`) : undefined;
    const fromRegistry = registry(sourceAccountId), toRegistry = destinationAccountId ? registry(destinationAccountId) : undefined;
    const [from, to, fromPortfolio, toPortfolio] = await Promise.all([
      tx.get(fromRef), toRef ? tx.get(toRef) : Promise.resolve(undefined),
      fromRegistry ? tx.get(fromRegistry) : Promise.resolve(undefined),
      toRegistry ? tx.get(toRegistry) : Promise.resolve(undefined),
    ]);
    const validate = (snap: typeof from, accountId: string) => {
      const value = snap.data();
      if (!value || value.id !== snap.ref.id || value.tenantId !== tenantId || value.accountId !== accountId || value.currency !== 'UGX' ||
        value.initialized !== true || typeof value.reconciliationReference !== 'string' || !value.reconciliationReference ||
        (value.scope?.kind === 'branch' && value.scope.branchId !== branchId) ||
        !['branch', 'organisation'].includes(value.scope?.kind) ||
        !Number.isSafeInteger(value.balanceUGX) || value.balanceUGX < 0 ||
        !Number.isSafeInteger(value.openingBalanceUGX) || value.openingBalanceUGX < 0) {
        throw new HttpsError('failed-precondition', 'Account unavailable');
      }
      if (!['bank', 'petty_cash'].includes(value.kind)) throw new HttpsError('failed-precondition', 'Account unavailable');
      return value;
    };
    const source = validate(from, sourceAccountId);
    const destination = to && toRef ? validate(to, destinationAccountId!) : undefined;
    // A Welfare balance is only moved by the operation-specific adapter. The
    // emulator's generic posting harness must never become a Welfare backdoor.
    if ((sourceAccountId === WELFARE_ACCOUNT_ID || destinationAccountId === WELFARE_ACCOUNT_ID) &&
      !['welfare_transfer', 'welfare_settlement'].includes(operation)) {
      throw new HttpsError('permission-denied', 'Welfare posting requires its dedicated operation');
    }
    const validatePortfolio = (snapshot: typeof fromPortfolio, id: string, account: typeof source, outgoing: boolean) => {
      if (!registry(id)) return;
      const portfolio = snapshot?.data();
      if (!portfolio || portfolio.tenantId !== tenantId || portfolio.id !== id || portfolio.status !== 'active' ||
        portfolio.currency !== 'UGX' || account.portfolioId !== id ||
        (classification === 'internal_transfer' && (outgoing ? portfolio.allowsTransfersOut !== true : portfolio.allowsTransfersIn !== true)) ||
        (portfolio.scope?.kind === 'branch' ? portfolio.scope.branchId !== branchId : portfolio.scope?.kind !== 'organisation')) {
        throw new HttpsError('failed-precondition', 'Portfolio unavailable');
      }
    };
    validatePortfolio(fromPortfolio, sourceAccountId, source, true);
    if (destination && destinationAccountId) validatePortfolio(toPortfolio, destinationAccountId, destination, false);
    const ledgerRefs = [
      (source.kind === 'bank' ? bankLedger : sourceLedger).doc(`${postingId}_debit`),
      ...(destination ? [(destination.kind === 'bank' ? bankLedger : sourceLedger).doc(`${postingId}_credit`)] : []),
    ];
    const recognitionRef = classification === 'expense_settlement' ? db.collection('backend_accounting_recognition').doc(digest(`${tenantId}\0expense\0${sourceRef}`)) : undefined;
    // Detect source reuse and corrupt partial evidence before staging any write.
    const [existingLedgers, existingRecognition, existingSource] = await Promise.all([
      tx.getAll(...ledgerRefs), recognitionRef ? tx.get(recognitionRef) : Promise.resolve(undefined),
      tx.get(sourceClaim),
    ]);
    if (existingLedgers.some(row => row.exists) || existingRecognition?.exists || existingSource.exists) throw new HttpsError('already-exists', 'Posting already exists');
    // The operation-specific service must perform every additional policy/employee/expense read here.
    const stageBusiness = prepareBusiness ? await prepareBusiness(tx, db, request) : undefined;
    if (source.balanceUGX < amountUGX) throw new HttpsError('failed-precondition', 'Insufficient balance');
    if (destination && !Number.isSafeInteger(destination.balanceUGX + amountUGX)) throw new HttpsError('invalid-argument', 'Balance overflow');
    const now = FieldValue.serverTimestamp();
    const base = { tenantId, accountDocumentId: fromRef.id, amount: amountUGX, accountDeltaUGX: -amountUGX,
      type: 'outgoing', movementClass: classification === 'internal_transfer' ? 'transfer_out' : 'expense',
      source: operation, reference_number: sourceRef, postedBy: uid, branchId, date: businessDate(), createdAt: now, updatedAt: now };
    tx.create(ledgerRefs[0], base);
    if (destination && toRef) {
      tx.create(ledgerRefs[1], { ...base, accountDocumentId: toRef.id, accountDeltaUGX: amountUGX,
        type: 'incoming', movementClass: 'transfer_in' });
      tx.update(toRef, { balanceUGX: destination.balanceUGX + amountUGX, lastPostingId: ledgerRefs[1].id, updatedAt: now });
    }
    tx.update(fromRef, { balanceUGX: source.balanceUGX - amountUGX, lastPostingId: ledgerRefs[0].id, updatedAt: now });
    if (recognitionRef) tx.create(recognitionRef, { tenantId, sourceRef, amountUGX, classification: 'expense', postingId, createdAt: now });
    tx.create(sourceClaim, { tenantId, operation, sourceRef, postingId, createdAt: now });
    stageBusiness?.(tx, postingId);
    const result = { postingId, ledgerIds: ledgerRefs.map(ref => ref.id) };
    tx.create(recordRef, { tenantId, operation, uid, key, payloadHash, result, createdAt: now });
    tx.create(db.collection('backend_financial_audit').doc(identity), {
      tenantId, branchId, uid, operation, sourceRef, postingId, accountDocumentIds: [fromRef.id, ...(toRef ? [toRef.id] : [])],
      ledgerIds: result.ledgerIds, correlationId: request.correlationId, createdAt: now,
    });
    return { ...result, replayed: false };
  });
}
