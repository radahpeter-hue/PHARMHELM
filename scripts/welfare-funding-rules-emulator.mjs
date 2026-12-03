import {readFileSync} from 'node:fs';
import {rejects} from 'node:assert/strict';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,runTransaction} from 'firebase/firestore';
import {requestWelfareFunding,approveWelfareFunding,issueWelfareFunding,receiveWelfareFunding,initializeWelfareAccount} from '../src/services/welfareFunding.ts';
const env=await initializeTestEnvironment({projectId:'demo-welfare-funding',firestore:{rules:readFileSync(process.env.WELFARE_RULES_FILE||'firestore.rules','utf8')}});
const tenant='martin',id='welfare_funding_acceptance_001';
const reference=(db,path,name)=>doc(db,path,name);
const accountId=tenant+'_management_petty_cash',welfareId=tenant+'_system_staff_welfare_fund';
try{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();
  for(const [uid,role,scope] of [['recipient','HR Head','masaka'],['finance','Finance Head','masaka'],['officer','Finance Officer','masaka'],['ceo','CEO','masaka'],['outsider','Finance Head','elsewhere'],['cashier','Cashier','masaka'],['dispenser','Dispenser','masaka'],['pharmacist','Pharmacist','masaka'],['manager','Branch Manager','masaka'],['qa','QA Head','masaka'],['marketing','Marketing Head','masaka'],['it','IT Head','masaka']])
   await setDoc(reference(db,'staff',uid),{tenantId:uid==='outsider'?'foreign':tenant,role,active:true,status:'active',assigned_branches:[scope],branch_id:scope});
  await setDoc(reference(db,'branches','masaka'),{tenantId:tenant,status:'active'});
  await setDoc(reference(db,'system_settings',tenant),{tenantId:tenant,managementCashAccountControlV1:true});
  await setDoc(reference(db,'finance_payment_accounts',accountId),{tenantId:tenant,accountId:'management_petty_cash',kind:'petty_cash',name:'Management Petty Cash',currency:'UGX',initialized:true,balanceUGX:2000000,openingBalanceUGX:2000000,reconciliationReference:'SOURCE-OPEN-001',lastPostingId:null,controlVersion:1});
  await setDoc(reference(db,'welfareAllocations','historical'),{tenantId:tenant,amount:600000,staffId:'recipient'});
 });
 const recipient=env.authenticatedContext('recipient').firestore(),finance=env.authenticatedContext('finance').firestore(),officer=env.authenticatedContext('officer').firestore(),ceo=env.authenticatedContext('ceo').firestore(),outsider=env.authenticatedContext('outsider').firestore();
 const request={tenantId:tenant,branchId:'masaka',branchName:'Masaka',actorId:'recipient',amountUGX:1000000,justification:'Welfare funding for staff',requestId:id};
 for(const role of ['cashier','dispenser','pharmacist','manager','qa','marketing','it']){
  const actor=env.authenticatedContext(role).firestore();
  await rejects(requestWelfareFunding({...request,actorId:role,requestId:'welfare_denied_'+role+'_001'},actor));
  if((await getDoc(reference(finance,'petty_cash_requisitions','welfare_denied_'+role+'_001'))).exists())throw Error('Unauthorized Welfare request persisted for '+role);
 }
 await rejects(requestWelfareFunding({...request,amountUGX:0},recipient));
 await rejects(requestWelfareFunding({...request,amountUGX:1.5},recipient));
 await rejects(requestWelfareFunding({...request,justification:'x'},recipient));
 const created=await requestWelfareFunding(request,recipient);
 if(created.replayed)throw Error('First request replayed.');
 if(!(await requestWelfareFunding(request,recipient)).replayed)throw Error('Request retry did not replay.');
 await rejects(requestWelfareFunding({...request,amountUGX:999999},recipient));
 await assertFails(updateDoc(reference(finance,'petty_cash_requisitions',id),{fundingPurpose:'ordinary'}));
 await assertFails(updateDoc(reference(finance,'petty_cash_requisitions',id),{status:'issued'}));
 await rejects(approveWelfareFunding({tenantId:tenant,requestId:id,actorId:'recipient',stage:'finance'},recipient));
 await rejects(approveWelfareFunding({tenantId:tenant,requestId:id,actorId:'officer',stage:'finance'},officer));
 await rejects(approveWelfareFunding({tenantId:tenant,requestId:id,actorId:'ceo',stage:'ceo'},ceo));
 await initializeWelfareAccount({tenantId:tenant,actorId:'finance',reconciliationReference:'WELFARE-ZERO-001'},finance);
 await assertFails(updateDoc(reference(finance,'finance_payment_accounts',welfareId),{balanceUGX:1000000}));
 await rejects(receiveWelfareFunding({tenantId:tenant,requestId:id,actorId:'recipient'},recipient));
 await approveWelfareFunding({tenantId:tenant,requestId:id,actorId:'finance',stage:'finance'},finance);
 await approveWelfareFunding({tenantId:tenant,requestId:id,actorId:'ceo',stage:'ceo'},ceo);
 const source=()=>getDoc(reference(finance,'finance_payment_accounts',accountId));
 const welfare=()=>getDoc(reference(finance,'finance_payment_accounts',welfareId));
 if((await source()).data().balanceUGX!==2000000||(await welfare()).data().balanceUGX!==0)throw Error('Approval posted cash.');
 await rejects(issueWelfareFunding({tenantId:tenant,requestId:id,actorId:'recipient'},recipient));
 await issueWelfareFunding({tenantId:tenant,requestId:id,actorId:'finance'},finance);
 if((await source()).data().balanceUGX!==1000000||(await welfare()).data().balanceUGX!==0)throw Error('Issue balances wrong.');
 if(!(await issueWelfareFunding({tenantId:tenant,requestId:id,actorId:'finance'},finance)).replayed)throw Error('Issue retry did not replay.');
 await rejects(receiveWelfareFunding({tenantId:tenant,requestId:id,actorId:'finance'},finance));
 await receiveWelfareFunding({tenantId:tenant,requestId:id,actorId:'recipient'},recipient);
 if((await source()).data().balanceUGX!==1000000||(await welfare()).data().balanceUGX!==1000000)throw Error('Receipt balances wrong.');
 if(!(await receiveWelfareFunding({tenantId:tenant,requestId:id,actorId:'recipient'},recipient)).replayed)throw Error('Receipt retry did not replay.');
 await assertFails(updateDoc(reference(recipient,'petty_cash_ledger','welfare_receipt_'+id),{amount:2000000}));
 await assertFails(deleteDoc(reference(finance,'petty_cash_ledger','welfare_issue_'+id)));
 await assertFails(setDoc(reference(finance,'petty_cash_ledger','welfare_issue_forged'),{tenantId:tenant,accountDocumentId:accountId,amount:1000000,type:'outgoing',accountDeltaUGX:-1000000,postedBy:'finance',fundingPurpose:'welfare_funding_v1'}));
 await assertFails(updateDoc(reference(outsider,'finance_payment_accounts',welfareId),{balanceUGX:2000000}));
 if((await getDoc(reference(finance,'welfareAllocations','historical'))).data().amount!==600000)throw Error('Historical Welfare changed.');
 const second='welfare_funding_competing_002',third='welfare_funding_competing_003';
 for(const requestId of [second,third]){
  await requestWelfareFunding({...request,requestId,amountUGX:700000},recipient);
  await approveWelfareFunding({tenantId:tenant,requestId,actorId:'finance',stage:'finance'},finance);
  await approveWelfareFunding({tenantId:tenant,requestId,actorId:'ceo',stage:'ceo'},ceo);
 }
 const competing=await Promise.allSettled([second,third].map(requestId=>issueWelfareFunding({tenantId:tenant,requestId,actorId:'finance'},finance)));
 if(competing.filter(x=>x.status==='fulfilled').length!==1||competing.filter(x=>x.status==='rejected').length!==1)throw Error('Competing funding issues did not serialize against the source balance.');
 const winning=competing[0].status==='fulfilled'?second:third;
 if((await source()).data().balanceUGX!==300000||(await welfare()).data().balanceUGX!==1000000)throw Error('Competing issue altered the wrong balance.');
 const recipientSession2=env.authenticatedContext('recipient').firestore();
 const simultaneous=await Promise.allSettled([recipient,recipientSession2].map(database=>receiveWelfareFunding({tenantId:tenant,requestId:winning,actorId:'recipient'},database)));
 console.log('Concurrent receipt outcomes:',simultaneous.map(x=>x.status==='fulfilled'?x.value:String(x.reason)),(await welfare()).data().balanceUGX);
 if(simultaneous.some(x=>x.status==='rejected')||(await welfare()).data().balanceUGX!==1700000)throw Error('Concurrent receipts duplicated or rejected the idempotent credit.');
 if((await source()).data().balanceUGX+(await welfare()).data().balanceUGX!==2000000)throw Error('Consolidated cash did not conserve the funded resources.');
 console.log('Authenticated funding request, two approvals, source issue, transit, recipient receipt, replay and direct-write denials passed.');
}finally{await env.cleanup();}
