import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCreditReceivables,receivableBalanceAt,inspectReceivables} from '../src/domain/finance/creditReceivablesPortfolio';
import {calculateBadDebtWriteOff,calculateReceivableSettlement} from '../src/domain/finance/receivableSettlement';
const row={id:'debt1',tenantId:'tenant_a',receipt_id:'sale1',amount_ugx:1000,outstanding_ugx:400,client_name:'Institution A',branch_id:'masaka',created_at:'2026-11-02T08:00:00Z',status:'outstanding'};
test('receivables total uses current outstanding, not original credit or repayments added again',()=>{
 const p=projectCreditReceivables('tenant_a',[row],[{id:'payment1',tenantId:'tenant_a',receivableId:'debt1',fromPortfolio:'receivables',amount:600,processedAt:'2026-11-02T10:00:00Z'}]);
 assert.equal(p.totalOutstandingUGX,400);assert.equal(p.repayments.length,1);assert.equal(p.rows[0].branchId,'masaka');
});
test('paid and legacy uncollected obligations preserve zero and original amount respectively',()=>{
 const p=projectCreditReceivables('tenant_a',[{...row,status:'paid',outstanding_ugx:0},{...row,id:'legacy',receipt_id:'',outstanding_ugx:undefined}]);
 assert.equal(p.totalOutstandingUGX,1000);
});
test('duplicate document or sale reference makes balance unavailable instead of counting debt twice',()=>{
 assert.throws(()=>projectCreditReceivables('tenant_a',[row,row]),/Duplicate/);
 assert.throws(()=>projectCreditReceivables('tenant_a',[row,{...row,id:'copy'}]),/same sale/);
});
test('tenant mixing, invalid money and inconsistent paid balances fail closed',()=>{
 for(const changes of [{tenantId:'other'},{amount_ugx:'1000'},{outstanding_ugx:-1},{outstanding_ugx:1001},{status:'paid'}])assert.throws(()=>projectCreditReceivables('tenant_a',[{...row,...changes}]));
});
test('unknown historical payments are not manufactured from amount minus outstanding',()=>{
 const p=projectCreditReceivables('tenant_a',[row]);assert.equal(p.repayments.length,0);assert.equal(p.totalOutstandingUGX,400);
});
test('only payments linked to saved debts appear and duplicates are rejected',()=>{
 const payment={id:'p',tenantId:'tenant_a',receivableId:'debt1',fromPortfolio:'receivables',amount:600};
 assert.equal(projectCreditReceivables('tenant_a',[row],[{...payment,receivableId:'unknown'}]).repayments.length,0);
 assert.throws(()=>projectCreditReceivables('tenant_a',[row],[payment,payment]),/Invalid/);
});
test('empty saved ledger is zero and no synthetic credit obligation is introduced',()=>assert.equal(projectCreditReceivables('tenant_a',[]).totalOutstandingUGX,0));

test('invalid amounts identify the record and field for reconciliation',()=>{
 assert.throws(()=>projectCreditReceivables('tenant_a',[{...row,amount_ugx:'1000'}]),/amount_ugx on credit record debt1/);
 assert.throws(()=>projectCreditReceivables('tenant_a',[{...row,outstanding_ugx:-1}]),/outstanding_ugx on credit record debt1/);
});

test('Treasury preserves fractional POS credit in the outstanding total',()=>{
 const records=[
  {...row,amount_ugx:105000.001,outstanding_ugx:105000.001},
  {...row,id:'debt2',receipt_id:'sale2',amount_ugx:293000,outstanding_ugx:293000}
 ];
 const result=projectCreditReceivables('tenant_a',records);
 assert.equal(result.rows[0].outstandingUGX,105000.001);
 assert.equal(result.totalOutstandingUGX,398000.001);
});

test('payment then write-off closes as mixed, and partial write-off retains collectible balance',()=>{
 const first=calculateReceivableSettlement({...row,amount_ugx:500_000,outstanding_ugx:500_000},300_000);
 assert.equal(first.after,200_000);
 const partial=calculateBadDebtWriteOff({...row,amount_ugx:500_000,outstanding_ugx:first.after},100_000);
 assert.equal(partial.status,'partial_writeoff');
 const next=calculateReceivableSettlement({...row,amount_ugx:500_000,outstanding_ugx:partial.after,writtenOffUGX:100_000},100_000);
 assert.equal(next.status,'closed_mixed');
 const full=calculateBadDebtWriteOff({...row,amount_ugx:500_000,outstanding_ugx:200_000},200_000);
 assert.equal(full.status,'closed_mixed');
 assert.throws(()=>calculateBadDebtWriteOff({...row,amount_ugx:500_000,outstanding_ugx:200_000},200_001),/exceeds/);
 assert.throws(()=>calculateReceivableSettlement({...row,amount_ugx:500_000,outstanding_ugx:0,status:'closed_mixed'},1),/exceeds/);
});

test('write-offs reconcile against history and historical reporting uses the finalization date',()=>{
 const credit={...row,amount_ugx:500_000,outstanding_ugx:0,writtenOffUGX:200_000,status:'closed_mixed',created_at:'2026-10-10'};
 const payment={id:'p1',tenantId:'tenant_a',receivableId:'debt1',fromPortfolio:'receivables',amount:300_000,processedAt:'2026-11-03'};
 const loss={id:'w1',tenantId:'tenant_a',receivableId:'debt1',kind:'writeoff',status:'finalized',amountUGX:200_000,accountingDate:'2026-12-04',reason:'Unrecoverable balance',supportingReference:'CASE-1'};
 const projected=projectCreditReceivables('tenant_a',[credit],[payment],[loss]);
 assert.equal(receivableBalanceAt(projected.rows[0],projected.repayments,'2026-10-31','2026-12-04',projected.writeoffs),500_000);
 assert.equal(receivableBalanceAt(projected.rows[0],projected.repayments,'2026-11-30','2026-12-04',projected.writeoffs),200_000);
 assert.equal(projected.rows[0].outstandingUGX,0);
 const inspected=inspectReceivables('tenant_a',[credit],[payment],[],undefined,undefined,[loss]);
 assert.equal(inspected.exceptions.filter(e=>e.id==='balance_debt1').length,0);
 assert.equal(projectCreditReceivables('tenant_a',[credit],[payment]).rows[0].writtenOffUGX,200_000);
});
