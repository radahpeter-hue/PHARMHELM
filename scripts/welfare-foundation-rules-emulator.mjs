import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {collection,doc,getDoc,getDocs,query,where,setDoc,updateDoc,deleteDoc} from 'firebase/firestore';

if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Authenticated Firestore emulator required.');
const env=await initializeTestEnvironment({projectId:'demo-welfare-foundation',firestore:{rules:readFileSync(process.env.WELFARE_RULES_FILE||'firestore.rules','utf8')}});
const tenant='martin',foreign='foreign';
const ref=(db,path,id)=>doc(db,path,id);
try{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();
  for(const [id,t,role] of [['finance',tenant,'Finance Head'],['worker',tenant,'Dispenser'],['outsider',foreign,'Finance Head']])
   await setDoc(ref(db,'staff',id),{tenantId:t,role,active:true,status:'active',assigned_branches:['masaka'],branch_id:'masaka'});
  await setDoc(ref(db,'branches','masaka'),{tenantId:tenant,status:'active'});
  await setDoc(ref(db,'welfare','old_benefit'),{tenantId:tenant,staffId:'worker',status:'approved',amount:9000});
  await setDoc(ref(db,'welfareAllocations','old_allocation'),{tenantId:tenant,staffId:'worker',amount:50000});
  await setDoc(ref(db,'finance_payment_accounts',tenant+'_management_bank'),{
   tenantId:tenant,accountId:'management_bank',name:'Management Bank',kind:'bank',currency:'UGX',initialized:true,
   balanceUGX:100000,openingBalanceUGX:100000,reconciliationReference:'BANK-OPEN-001',lastPostingId:null,controlVersion:1});
 });
 const finance=env.authenticatedContext('finance',{tenantId:tenant}).firestore();
 const worker=env.authenticatedContext('worker',{tenantId:tenant}).firestore();
 const outsider=env.authenticatedContext('outsider',{tenantId:foreign}).firestore();
 if(process.env.WELFARE_BASELINE_PROBE){
  const id='baseline_unfunded',move='transfer_'+id;
  await env.withSecurityRulesDisabled(ctx=>setDoc(ref(ctx.firestore(),'banking_records',move),{tenantId:tenant,transferId:id,accountDeltaUGX:1000}));
  await assertSucceeds(setDoc(ref(finance,'cashTransfers',id),{tenantId:tenant,amount:1000,fromPortfolio:'welfare',toPortfolio:'banked',bankMovementId:move}));
  console.log('Baseline permits unbacked generic Welfare transfer.');
 }else{
 await assertSucceeds(getDocs(query(collection(finance,'welfare'),where('tenantId','==',tenant))));
 await assertSucceeds(getDoc(ref(worker,'welfare','old_benefit')));
 await assertSucceeds(getDoc(ref(finance,'welfareAllocations','old_allocation')));
 await assertFails(getDoc(ref(outsider,'welfare','old_benefit')));
 await assertFails(getDoc(ref(outsider,'welfareAllocations','old_allocation')));
 for(const db of [finance,worker]){
  await assertFails(setDoc(ref(db,'welfareAllocations','new_allocation'),{tenantId:tenant,staffId:'worker',amount:10000,fromWelfareManagement:true}));
  await assertFails(updateDoc(ref(db,'welfareAllocations','old_allocation'),{amount:100000}));
  await assertFails(deleteDoc(ref(db,'welfare','old_benefit')));
  await assertFails(setDoc(ref(db,'welfare','new_benefit'),{tenantId:tenant,staffId:'worker',amount:1000,status:'approved',fromWelfareManagement:true}));
 }
 await assertFails(updateDoc(ref(finance,'welfare','old_benefit'),{amount:100000}));
 await assertFails(setDoc(ref(finance,'management_expenses','welfare_expense'),{tenantId:tenant,category:'Staff Welfare',amount:1000,status:'draft',fromWelfareManagement:true}));
 await assertSucceeds(setDoc(ref(finance,'management_expenses','ordinary_expense'),{tenantId:tenant,category:'Rent',amount:1000,status:'draft'}));
 await assertFails(setDoc(ref(finance,'branch_expenses','welfare_expense'),{tenantId:tenant,branch_id:'masaka',category:'Staff Welfare',amount_ugx:1000,status:'Pending',cashPaymentVersion:1,logged_by:'finance'}));
 await assertSucceeds(setDoc(ref(finance,'branch_expenses','ordinary_expense'),{tenantId:tenant,branch_id:'masaka',category:'Supplies',amount_ugx:1000,status:'Pending',cashPaymentVersion:1,logged_by:'finance'}));
 await assertFails(updateDoc(ref(finance,'finance_payment_accounts',tenant+'_management_bank'),{balanceUGX:1000000}));
 await assertFails(setDoc(ref(finance,'finance_payment_accounts',tenant+'_welfare'),{tenantId:tenant,accountId:'welfare',balanceUGX:100000,registeredBy:'finance'}));

 // The old generic cashTransfers contract accepts a preexisting bank record;
 // both Welfare directions must fail even with that legacy precondition met.
 for(const [source,destination,delta] of [['welfare','banked',1000],['banked','welfare',-1000]]){
  const id='attempt_'+source+'_'+destination,move='transfer_'+id;
  await env.withSecurityRulesDisabled(ctx=>setDoc(ref(ctx.firestore(),'banking_records',move),{
   tenantId:tenant,transferId:id,accountDeltaUGX:delta}));
  await assertFails(setDoc(ref(finance,'cashTransfers',id),{tenantId:tenant,amount:1000,
   fromPortfolio:source,toPortfolio:destination,bankMovementId:move,fromWelfareManagement:true}));
 }
 const bank=await getDoc(ref(finance,'finance_payment_accounts',tenant+'_management_bank'));
 if(bank.data().balanceUGX!==100000)throw Error('Rejected welfare transfers changed the bank balance.');
 console.log('Welfare foundation: authenticated history, tenant boundary, generic write denials, legacy transfer bypass rejection and unrelated expense passed.');
 }
}finally{await env.cleanup();}
