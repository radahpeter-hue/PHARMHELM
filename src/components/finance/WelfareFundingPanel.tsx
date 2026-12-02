import React,{useCallback,useEffect,useRef,useState} from 'react';
import {collection,getDocs,limit,query,startAfter,where,type DocumentSnapshot} from 'firebase/firestore';
import {db} from '../../firebase';
import {useAuth} from '../../contexts/AuthContext';
import type {PettyCashRequisition} from '../../types';
import {useManagementPaymentAccounts} from './ManagementPaymentAccounts';
import {initializeWelfareAccount,receiveWelfareFunding,requestWelfareFunding,WELFARE_ACCOUNT,WELFARE_FUNDING} from '../../services/welfareFunding';
import {treasuryButton,treasuryField} from './TreasuryAccountControls';

type FundingRequest=PettyCashRequisition&{logged_by:string;recipient_uid:string;reference_number:string;fundingPurpose:string};
const format=(value:number)=>'UGX '+value.toLocaleString();
export function WelfareFundingPanel(){
 const {profile,activeBranchId,activeBranch,hasPermission}=useAuth();
 const tenantId=profile?.tenantId||'';
 const {accounts,error:accountError,loading:accountLoading}=useManagementPaymentAccounts(true);
 const account=accounts.find(a=>a.accountId===WELFARE_ACCOUNT);
 const [rows,setRows]=useState<FundingRequest[]>([]),[cursor,setCursor]=useState<DocumentSnapshot|null>(null),[more,setMore]=useState(false),[loading,setLoading]=useState(false);
 const [amount,setAmount]=useState(''),[reason,setReason]=useState(''),[reconciliation,setReconciliation]=useState('');
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[open,setOpen]=useState(false);
 const locked=useRef(false),requestId=useRef(crypto.randomUUID());
 const canOperate=hasPermission('finance','operate');
 const reload=useCallback(async(next:DocumentSnapshot|null=null)=>{
  if(!tenantId)return;
  setLoading(true);
  try{
   const parts=[where('tenantId','==',tenantId),where('fundingPurpose','==',WELFARE_FUNDING),limit(51)];
   const snapshot=await getDocs(query(collection(db,'petty_cash_requisitions'),...(next?[...parts,startAfter(next)]:parts)));
   const visible=snapshot.docs.slice(0,50).map(d=>({...d.data(),id:d.id}) as FundingRequest);
   setRows(previous=>next?[...previous,...visible]:visible);
   setCursor(snapshot.docs[49]||null);setMore(snapshot.size>50);setMessage('');
  }catch(e){setMessage(e instanceof Error?e.message:'Funding records unavailable.');}
  finally{setLoading(false);}
 },[tenantId]);
 useEffect(()=>{void reload();},[reload]);
 async function perform(action:()=>Promise<unknown>){
  if(locked.current)return;locked.current=true;setBusy(true);setMessage('');
  try{await action();await reload();}catch(e){setMessage(e instanceof Error?e.message:'Funding action failed.');}
  finally{locked.current=false;setBusy(false);}
 }
 const status=(name:string)=>rows.filter(r=>r.status===name).reduce((sum,r)=>sum+r.amount_requested,0);
 return <section aria-label="Welfare funding" className="min-w-0 space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 text-zinc-900 sm:p-5">
  <h3 className="font-bold">Welfare funding</h3>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
   {[['Received balance',accountLoading?'Loading…':accountError?'Unavailable':account?.initialized?format(account.balanceUGX):'Reconciliation required'],
     ['Requested',format(status('pending')+status('finance_approved'))],['Approved',format(status('approved'))],['In transit',format(status('issued'))]].map(([label,value])=><div key={label} className="rounded-xl bg-zinc-50 p-3"><p className="text-xs font-medium text-zinc-600">{label}</p><p className="break-words font-bold">{value}</p></div>)}
  </div>
  {accountError&&<p role="alert" className="text-red-800">{accountError}</p>}
  {!account&&!accountLoading&&!accountError&&canOperate&&<details className="rounded-xl border border-amber-300 p-3">
   <summary className="cursor-pointer font-semibold">Open reconciled Welfare account</summary>
   <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();void perform(()=>initializeWelfareAccount({tenantId,actorId:profile!.uid,reconciliationReference:reconciliation}));}}>
    <p className="text-sm text-amber-900 sm:col-span-2">Confirm a zero opening balance against the actual records before accepting new funding.</p>
    <label className="text-sm">Zero-balance reconciliation reference<input required minLength={5} value={reconciliation} onChange={e=>setReconciliation(e.target.value)} className={treasuryField}/></label>
    <button disabled={busy} className={treasuryButton}>Confirm zero opening balance</button>
   </form>
  </details>}
  {canOperate&&activeBranchId&&<div>
   <button type="button" onClick={()=>setOpen(true)} className={treasuryButton}>Request Funding</button>
   {open&&<div role="dialog" aria-modal="true" aria-label="Request Welfare funding" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
    <form className="max-h-[90dvh] w-full max-w-lg space-y-3 overflow-y-auto rounded-2xl bg-white p-5 text-zinc-900" onSubmit={e=>{e.preventDefault();void perform(async()=>{
     const parsed=Number(amount);
     if(!Number.isSafeInteger(parsed)||parsed<=0)throw Error('Enter a positive whole UGX amount.');
     await requestWelfareFunding({tenantId,branchId:activeBranchId,branchName:activeBranch?.name||activeBranchId,actorId:profile!.uid,amountUGX:parsed,justification:reason,requestId:requestId.current});
     requestId.current=crypto.randomUUID();setAmount('');setReason('');setOpen(false);
    });}}>
     <h4 className="text-lg font-bold">Request Welfare funding</h4>
     <label className="block text-sm">Amount (UGX)<input required type="number" min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)} className={treasuryField}/></label>
     <label className="block text-sm">Justification<textarea required minLength={5} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} className={treasuryField}/></label>
     <div className="flex flex-wrap gap-2"><button disabled={busy} className={treasuryButton}>Submit requisition</button><button type="button" onClick={()=>setOpen(false)} className="min-h-11 rounded-xl border border-zinc-400 px-4">Cancel</button></div>
    </form>
   </div>}
  </div>}
  <div className="space-y-2">{rows.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 p-3 text-sm">
    <div className="min-w-0"><p className="break-all font-semibold">{row.reference_number||'WFR-'+row.id}</p><p>{format(row.amount_requested)} · {row.status.replaceAll('_',' ')} · {row.branch_name}</p><p className="break-words text-zinc-600">{row.reason}</p></div>
    {row.status==='issued'&&row.recipient_uid===profile?.uid&&<button type="button" disabled={busy||!account?.initialized} onClick={()=>void perform(()=>receiveWelfareFunding({tenantId,requestId:row.id,actorId:profile!.uid}))} className={treasuryButton}>Confirm receipt</button>}
   </div>)}</div>
  {!rows.length&&!loading&&<p className="text-sm text-zinc-600">No Welfare funding requisitions in this page.</p>}
  <div className="flex gap-3"><button type="button" disabled={loading} onClick={()=>void reload()} className="min-h-11 rounded-xl border border-zinc-300 px-3">Refresh funding</button>{more&&cursor&&<button type="button" disabled={loading} onClick={()=>void reload(cursor)} className="min-h-11 rounded-xl border border-zinc-300 px-3">More</button>}</div>
  {message&&<p role="alert" className="break-words text-sm text-red-800">{message}</p>}
 </section>;
}
