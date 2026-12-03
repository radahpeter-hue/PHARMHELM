import test from 'node:test';
import assert from 'node:assert/strict';
import {collectCashOutflows} from '../src/domain/finance/cashOutflows';
import {calculateProfitability} from '../src/domain/finance/profitability';
import {treasuryPositions,verifiedLiquidPosition} from '../src/domain/finance/treasuryOverview';
import {managementLedgerCollection,mapAuthoritativeMovement,assertAuthoritativePostingBalance} from '../src/domain/finance/authoritativePortfolioLedger';
import {WELFARE_ACCOUNT} from '../src/services/welfareFunding';
import type {ManagementPaymentAccount} from '../src/services/managementCashPosting';

const tenantId='martin',requestId='welfare_funding_acceptance_001';
const account=(accountId:string,balanceUGX:number,openingBalanceUGX:number):ManagementPaymentAccount=>({
 id:tenantId+'_'+accountId,tenantId,accountId,name:accountId,kind:'petty_cash',currency:'UGX',
 initialized:true,balanceUGX,openingBalanceUGX,reconciliationReference:'TEST-RECONCILED-001'
});
const source=account('management_petty_cash',1000000,2000000),welfare=account(WELFARE_ACCOUNT,1000000,0);
const issue={id:'welfare_issue_'+requestId,tenantId,accountDocumentId:source.id,amount:1000000,
 accountDeltaUGX:-1000000,type:'outgoing',source:'Welfare funding in transit',fundingPurpose:'welfare_funding_v1',
 requisitionId:requestId,reference_number:'WFI-'+requestId,date:'2026-12-03',postedBy:'finance',excludeFromOpexRollup:true};
const receipt={id:'welfare_receipt_'+requestId,tenantId,accountDocumentId:welfare.id,amount:1000000,
 accountDeltaUGX:1000000,type:'incoming',source:'Welfare funding received',fundingPurpose:'welfare_funding_v1',
 requisitionId:requestId,sourceMovementId:issue.id,reference_number:'WFR-'+requestId,date:'2026-12-03',postedBy:'recipient',excludeFromOpexRollup:true};

test('issued funding remains in transit until one linked Welfare credit',()=>{
 const positions=treasuryPositions({tenantId,branches:[],portfolios:[],accounts:[source,welfare]});
 assert.equal(positions.find(p=>p.id==='petty')?.balanceUGX,1000000);
 assert.equal(positions.find(p=>p.id==='welfare')?.balanceUGX,1000000);
 assert.equal(verifiedLiquidPosition(positions).balanceUGX,2000000);
 assert.equal(managementLedgerCollection(welfare),'petty_cash_ledger');
 const debit=mapAuthoritativeMovement(issue.id,issue,source);
 const credit=mapAuthoritativeMovement(receipt.id,receipt,welfare);
 assert.equal(debit.linkedRecordId,requestId);
 assert.equal(credit.linkedRecordId,requestId);
 assertAuthoritativePostingBalance(source,[debit]);
 assertAuthoritativePostingBalance(welfare,[credit]);
});

test('internal funding principal does not enter cash outflows or operating expense',()=>{
 const outflows=collectCashOutflows({tenantId,accounts:[source,welfare],movements:[
  {...issue,collection:'petty_cash_ledger'},{...receipt,collection:'petty_cash_ledger'}],
  supplierPayments:[],creditPayments:[]});
 assert.equal(outflows.length,0);
 const report=calculateProfitability({petty_cash_ledger:[issue,receipt]}, {tenantId});
 assert.equal(report.operatingExpenses,0);
});
