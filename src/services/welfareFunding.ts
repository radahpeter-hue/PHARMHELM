import {doc, getDoc, runTransaction, serverTimestamp, type Firestore} from 'firebase/firestore';
import {db} from '../firebase';
import {managementAccountDocumentId, MANAGEMENT_CASH_ACCOUNT} from './managementCashPosting';

export const WELFARE_FUNDING = 'welfare_funding_v1';
export const WELFARE_ACCOUNT = 'system_staff_welfare_fund';
const safeId = /^[A-Za-z0-9_-]{20,100}$/;
const positiveUGX = (amount:number) => Number.isSafeInteger(amount) && amount > 0;
const requestRef = (database:Firestore,id:string) => doc(database,'petty_cash_requisitions',id);
const issueRef = (database:Firestore,id:string) => doc(database,'petty_cash_issues','welfare_issue_'+id);

/** The request ID survives an uncertain network response and is the sole issue/receipt identity. */
export async function requestWelfareFunding(input:{tenantId:string;branchId:string;branchName:string;actorId:string;amountUGX:number;justification:string;requestId:string},database:Firestore=db){
 const {tenantId,branchId,branchName,actorId,amountUGX,requestId}=input;
 const reason=input.justification.trim();
 if(!safeId.test(requestId)||!tenantId||!branchId||!actorId||!positiveUGX(amountUGX)||reason.length<5||reason.length>1000)throw Error('Enter a positive whole UGX amount and a justification of at least five characters.');
 const ref=requestRef(database,requestId);
 try{return await runTransaction(database,async tx=>{
  const prior=await tx.get(ref);
  if(prior.exists()){
   const r=prior.data();
   if(r.fundingPurpose!==WELFARE_FUNDING||r.tenantId!==tenantId||r.branch_id!==branchId||r.amount_requested!==amountUGX||r.reason!==reason||r.logged_by!==actorId||r.recipient_uid!==actorId||r.sourceAccountId!==MANAGEMENT_CASH_ACCOUNT||r.destinationAccountId!==WELFARE_ACCOUNT)throw Error('Funding request reference conflicts with an existing request.');
   return {id:ref.id,replayed:true};
  }
  tx.set(ref,{tenantId,branch_id:branchId,branch_name:branchName,requisition_date:new Date().toISOString().slice(0,10),amount_requested:amountUGX,reason,urgency:'normal',status:'pending',logged_by:actorId,recipient_uid:actorId,fundingPurpose:WELFARE_FUNDING,sourceAccountId:MANAGEMENT_CASH_ACCOUNT,destinationAccountId:WELFARE_ACCOUNT,reference_number:'WFR-'+requestId,created_at:serverTimestamp()});
  return {id:ref.id,replayed:false};
 });}catch(error){
  const prior=await getDoc(ref);
  if(prior.exists()){
   const r=prior.data();
   if(r.fundingPurpose===WELFARE_FUNDING&&r.tenantId===tenantId&&r.branch_id===branchId
     &&r.amount_requested===amountUGX&&r.reason===reason&&r.logged_by===actorId&&r.recipient_uid===actorId
     &&r.sourceAccountId===MANAGEMENT_CASH_ACCOUNT&&r.destinationAccountId===WELFARE_ACCOUNT)return {id:ref.id,replayed:true};
  }
  throw error;
 }
}

export async function approveWelfareFunding(input:{tenantId:string;requestId:string;actorId:string;stage:'finance'|'ceo'|'reject'},database:Firestore=db){
 const {tenantId,requestId,actorId,stage}=input;
 if(!safeId.test(requestId)||!actorId)throw Error('Invalid funding approval identity.');
 return runTransaction(database,async tx=>{
  const ref=requestRef(database,requestId),issue=issueRef(database,requestId);
  const [snapshot,priorIssue]=await Promise.all([tx.get(ref),tx.get(issue)]);
  if(!snapshot.exists()||snapshot.data().tenantId!==tenantId||snapshot.data().fundingPurpose!==WELFARE_FUNDING)throw Error('Funding request unavailable.');
  const r=snapshot.data();
  if(r.logged_by===actorId||!(['pending','finance_approved'].includes(r.status)))throw Error('Funding approval is no longer available.');
  if(stage==='finance'&&r.status==='pending')tx.update(ref,{status:'finance_approved',finance_approval_by:actorId,finance_approval_at:serverTimestamp()});
  else if(stage==='ceo'&&r.status==='finance_approved'&&!priorIssue.exists()){
   tx.update(ref,{status:'approved',ceo_approval_by:actorId,ceo_approval_at:serverTimestamp()});
   tx.set(issue,{tenantId,requisition_id:requestId,branch_id:r.branch_id,branch_name:r.branch_name,amount:r.amount_requested,issue_date:new Date().toISOString().slice(0,10),reference_number:'WFI-'+requestId,status:'pending',issued_by:'',issued_at:null,recipient_uid:r.recipient_uid,fundingPurpose:WELFARE_FUNDING,created_at:serverTimestamp()});
  }else if(stage==='reject'&&!priorIssue.exists())tx.update(ref,{status:'rejected',rejected_by:actorId,rejected_at:serverTimestamp()});
  else throw Error('Approval stage changed. Refresh the request.');
 });
}

/** Issue and receipt are separate atomic transitions. Cash in transit is the completed, unreceived issue. */
export async function issueWelfareFunding(input:{tenantId:string;requestId:string;actorId:string},database:Firestore=db){
 const {tenantId,requestId,actorId}=input;
 if(!safeId.test(requestId)||!actorId)throw Error('Invalid funding issue identity.');
 const req=requestRef(database,requestId),issue=issueRef(database,requestId),account=doc(database,'finance_payment_accounts',managementAccountDocumentId(tenantId));
 const movement=doc(database,'petty_cash_ledger','welfare_issue_'+requestId);
 try{return await runTransaction(database,async tx=>{
  const [r,i,a,m]=await Promise.all([tx.get(req),tx.get(issue),tx.get(account),tx.get(movement)]);
  if(!r.exists()||r.data().tenantId!==tenantId||r.data().fundingPurpose!==WELFARE_FUNDING||!i.exists()||i.data().requisition_id!==requestId||i.data().tenantId!==tenantId)throw Error('Funding request or issue unavailable.');
  if(r.data().status==='issued'&&i.data().status==='completed'&&m.exists()){
   if(m.data().postedBy!==actorId||i.data().issued_by!==actorId||m.data().amount!==r.data().amount_requested)throw Error('Issue replay conflicts with the original posting.');
   return {replayed:true};
  }
  if(r.data().status!=='approved'||i.data().status!=='pending'||m.exists())throw Error('Funding issue has changed. Refresh the request.');
  const amount=r.data().amount_requested;
  if(!a.exists()||a.data().tenantId!==tenantId||a.data().accountId!==MANAGEMENT_CASH_ACCOUNT||a.data().currency!=='UGX'||a.data().initialized!==true||a.data().active===false||a.data().status==='inactive'||!a.data().reconciliationReference||!Number.isSafeInteger(a.data().balanceUGX)||a.data().balanceUGX<amount)throw Error('Management Petty Cash is unavailable or insufficient.');
  const now=serverTimestamp(),date=new Date().toISOString().slice(0,10);
  tx.set(movement,{tenantId,amount,type:'outgoing',accountDeltaUGX:-amount,accountDocumentId:account.id,source:'Welfare funding in transit',reference_number:i.data().reference_number,requisitionId:requestId,issueId:issue.id,excludeFromOpexRollup:true,fundingPurpose:WELFARE_FUNDING,postedBy:actorId,date,createdAt:now,updatedAt:now});
  tx.update(account,{balanceUGX:a.data().balanceUGX-amount,lastPostingId:movement.id,updatedAt:now});
  tx.update(issue,{status:'completed',issued_by:actorId,issued_at:now,sourceMovementId:movement.id});
  tx.update(req,{status:'issued',issued_by:actorId,issued_at:now,sourceMovementId:movement.id});
  return {replayed:false};
 });}catch(error){
  // The rules can reject a losing concurrent commit before the SDK retries it.
  // Read the immutable posting after that response, then accept only an exact replay.
  const [r,i,m]=await Promise.all([getDoc(req),getDoc(issue),getDoc(movement)]);
  if(r.exists()&&i.exists()&&m.exists()&&r.data().tenantId===tenantId&&r.data().fundingPurpose===WELFARE_FUNDING
    &&r.data().status==='issued'&&i.data().status==='completed'&&i.data().issued_by===actorId
    &&m.data().requisitionId===requestId&&m.data().amount===r.data().amount_requested&&m.data().postedBy===actorId)return {replayed:true};
  throw error;
 }
}

export async function receiveWelfareFunding(input:{tenantId:string;requestId:string;actorId:string},database:Firestore=db){
 const {tenantId,requestId,actorId}=input;
 if(!safeId.test(requestId)||!actorId)throw Error('Invalid receipt identity.');
 const req=requestRef(database,requestId),issue=issueRef(database,requestId),source=doc(database,'petty_cash_ledger','welfare_issue_'+requestId);
 const account=doc(database,'finance_payment_accounts',managementAccountDocumentId(tenantId,WELFARE_ACCOUNT));
 const movement=doc(database,'petty_cash_ledger','welfare_receipt_'+requestId);
 try{return await runTransaction(database,async tx=>{
  const [r,i,s,a,m]=await Promise.all([tx.get(req),tx.get(issue),tx.get(source),tx.get(account),tx.get(movement)]);
  if(!r.exists()||r.data().tenantId!==tenantId||r.data().fundingPurpose!==WELFARE_FUNDING||r.data().recipient_uid!==actorId||!i.exists()||i.data().recipient_uid!==actorId)throw Error('Only the designated Welfare recipient can confirm receipt.');
  if(r.data().status==='received'&&i.data().status==='received'&&m.exists()&&m.data().sourceMovementId===source.id){
   if(m.data().postedBy!==actorId||m.data().amount!==r.data().amount_requested)throw Error('Receipt replay conflicts with the original posting.');
   return {replayed:true};
  }
  const amount=r.data().amount_requested;
  if(r.data().status!=='issued'||i.data().status!=='completed'||m.exists()||!s.exists()||s.data().amount!==amount||s.data().requisitionId!==requestId||s.data().issueId!==issue.id||s.data().tenantId!==tenantId)throw Error('Funds have not been issued or the receipt has changed.');
  if(!a.exists()||a.data().tenantId!==tenantId||a.data().accountId!==WELFARE_ACCOUNT||a.data().currency!=='UGX'||a.data().initialized!==true||a.data().active===false||!Number.isSafeInteger(a.data().balanceUGX)||!Number.isSafeInteger(a.data().balanceUGX+amount))throw Error('Reconcile the Welfare account before confirming receipt.');
  const now=serverTimestamp(),date=new Date().toISOString().slice(0,10);
  tx.set(movement,{tenantId,amount,type:'incoming',accountDeltaUGX:amount,accountDocumentId:account.id,source:'Welfare funding received',reference_number:'WFR-'+requestId,requisitionId:requestId,issueId:issue.id,sourceMovementId:source.id,excludeFromOpexRollup:true,fundingPurpose:WELFARE_FUNDING,postedBy:actorId,date,createdAt:now,updatedAt:now});
  tx.update(account,{balanceUGX:a.data().balanceUGX+amount,lastPostingId:movement.id,updatedAt:now});
  tx.update(issue,{status:'received',received_by:actorId,received_at:now,receiptMovementId:movement.id});
  tx.update(req,{status:'received',received_by:actorId,received_at:now,receiptMovementId:movement.id});
  return {replayed:false};
 });}catch(error){
  const [r,i,m]=await Promise.all([getDoc(req),getDoc(issue),getDoc(movement)]);
  if(r.exists()&&i.exists()&&m.exists()&&r.data().tenantId===tenantId&&r.data().fundingPurpose===WELFARE_FUNDING
    &&r.data().recipient_uid===actorId&&r.data().status==='received'&&i.data().status==='received'
    &&i.data().received_by===actorId&&m.data().sourceMovementId===source.id&&m.data().postedBy===actorId
    &&m.data().amount===r.data().amount_requested)return {replayed:true};
  throw error;
 }
}

/** A missing account is opened only after explicit zero-balance reconciliation by Finance. */
export async function initializeWelfareAccount(input:{tenantId:string;actorId:string;reconciliationReference:string},database:Firestore=db){
 const {tenantId,actorId}=input,reference=input.reconciliationReference.trim();
 if(!tenantId||!actorId||reference.length<5||reference.length>150)throw Error('A signed zero-balance reconciliation reference is required.');
 const account=doc(database,'finance_payment_accounts',managementAccountDocumentId(tenantId,WELFARE_ACCOUNT));
 const settings=doc(database,'system_settings',tenantId);
 return runTransaction(database,async tx=>{
  const [prior,control]=await Promise.all([tx.get(account),tx.get(settings)]);
  if(prior.exists())throw Error('The Welfare account already exists.');
  if(!control.exists()||control.data().managementCashAccountControlV1!==true)throw Error('Finance account control is not activated.');
  const now=serverTimestamp();
  tx.set(account,{tenantId,accountId:WELFARE_ACCOUNT,name:'Staff Welfare Fund',kind:'petty_cash',currency:'UGX',initialized:true,balanceUGX:0,openingBalanceUGX:0,openingEntryCount:0,reconciliationReference:reference,registeredBy:actorId,registeredAt:now,updatedAt:now,lastPostingId:null,controlVersion:1,scope:{kind:'organisation'},portfolioClassification:'petty_cash'});
 });
}
