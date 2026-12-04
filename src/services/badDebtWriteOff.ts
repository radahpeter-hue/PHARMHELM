import { doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { BAD_DEBT_KIND, calculateBadDebtWriteOff, normalizeBadDebtWriteOff,
  RECEIVABLE_SETTLEMENTS, type BadDebtWriteOffIntent } from '../domain/finance/receivableSettlement';
import { kampalaBusinessDate } from '../utils/eodBusinessDate';

/** One immutable expense source and one canonical balance update, committed together. No cash movement. */
export async function writeOffBadDebt(raw: BadDebtWriteOffIntent, database: Firestore = db) {
  const input = normalizeBadDebtWriteOff(raw);
  const {tenantId, receivableId, actorId, amountUGX, requestId, accountingDate} = input;
  if (accountingDate !== kampalaBusinessDate()) throw new Error('Write-offs must be recognized on the finalization date.');
  if (database === db && auth.currentUser?.uid !== actorId) throw new Error('Sign in as the processing Finance user.');
  const evidenceRef = doc(database, RECEIVABLE_SETTLEMENTS, requestId);
  const receivableRef = doc(database, 'credit_receivables', receivableId);
  return runTransaction(database, async tx => {
    const previous = await tx.get(evidenceRef);
    if (previous.exists()) {
      const data = previous.data();
      if (data.kind !== BAD_DEBT_KIND || Object.entries(input).some(([key,value]) => data[key] !== value))
        throw new Error('This write-off request belongs to another transaction.');
      return {writeOffId:requestId, remainingUGX:data.outstandingAfterUGX as number, replayed:true};
    }
    const record = await tx.get(receivableRef);
    const row = record.data();
    if (!row || row.tenantId !== tenantId) throw new Error('The canonical receivable is unavailable.');
    const branchId = String(row.branch_id || row.branchId || '');
    const sourceSaleId = String(row.receipt_id || row.saleId || '');
    const invoiceId = String(row.invoiceId || row.invoice_id || '');
    if (!branchId || (!sourceSaleId && !invoiceId)) throw new Error('Reconcile the original sale or invoice first.');
    const {before,after,writtenOffUGX,status} = calculateBadDebtWriteOff(row, amountUGX);
    const recordedAt = serverTimestamp();
    tx.set(evidenceRef, {...input, kind:BAD_DEBT_KIND, branchId, sourceSaleId, invoiceId,
      invoiceNumber:String(row.invoice_number || row.receiptNumber || ''),
      customerId:String(row.debtorId || row.institution_id || row.client_id || ''),
      customerName:String(row.client_name || row.institution_name || ''),
      outstandingBeforeUGX:before, outstandingAfterUGX:after, writtenOffAfterUGX:writtenOffUGX,
      status:'finalized', recordedAt});
    tx.update(receivableRef, {outstanding_ugx:after, writtenOffUGX, status,
      lastSettlementId:requestId, lastProcessedAt:recordedAt});
    return {writeOffId:requestId, remainingUGX:after, replayed:false};
  });
}
