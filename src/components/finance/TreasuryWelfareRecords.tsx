import {recordedAmount,welfareHistoricalBalance,type WelfareHistory} from '../../domain/finance/welfareHistoricalBalance';
import {TreasuryLedgerExports} from './TreasuryLedgerExports';
import {Users, List} from 'lucide-react';
import {TreasuryKpi, treasuryGrid} from './TreasuryPresentation';
import React,{useEffect,useState} from 'react';
import {collection,doc,getDoc,getDocs,query,where} from 'firebase/firestore';
import {db} from '../../firebase';
import {belongsToManagementPettyCash} from '../../services/managementCashPosting';
import {formatEodAmount} from '../../utils/eodMoney';
import {treasuryField} from './TreasuryAccountControls';
import {useManagementPaymentAccounts} from './ManagementPaymentAccounts';
import {WELFARE_ACCOUNT} from '../../services/welfareFunding';
/** Recorded allocations and benefits are evidence, not a verified spendable reserve. */
export function useTreasuryWelfareEvidence(tenantId:string,revision:number){
 const [rows,setRows]=useState<WelfareHistory[]|null>(null),[error,setError]=useState('');
 const [funding,setFunding]=useState<WelfareHistory[]|null>(null);
 useEffect(()=>{let live=true;setRows(null);setError('');Promise.all(['welfareAllocations','welfare'].map(async source=>{
  const snapshot=await getDocs(query(collection(db,source),where('tenantId','==',tenantId)));
  return Promise.all(snapshot.docs.map(async d=>{const r=d.data();const raw=r.date||r.createdAt||r.created_at;const date=typeof raw==='string'?raw.slice(0,10):raw?.toDate instanceof Function?raw.toDate().toISOString().slice(0,10):'';
   let amount=recordedAmount(r.amount);
   if(amount===null&&source==='welfare'&&['approved','completed'].includes(r.status)
    &&d.id.startsWith('pos_welfare_')&&typeof r.saleId==='string'&&r.saleId&&!r.saleId.includes('/')){
    const sale=await getDoc(doc(db,'sales',r.saleId)).then(snapshot=>snapshot.data(),()=>undefined);
    if(sale?.tenantId===tenantId&&sale?.paymentMethod==='staff_welfare'
      &&(!r.receiptNumber||r.receiptNumber===sale.receiptNumber)){
     amount=recordedAmount(sale.welfareAmount??sale.totalAmount??sale.total);
    }
   }
   return {id:source+'/'+d.id,source,reference:String(r.reference_number||r.notes||r.receiptNumber||(source==='welfareAllocations'?'Welfare funding allocation':'Welfare benefit')),date,amount,status:String(r.status||''),type:source==='welfareAllocations'?'Funding allocation record':String(r.type||'Welfare benefit record')};}));
 })).then(results=>{if(live)setRows(results.flat().sort((a,b)=>b.date.localeCompare(a.date)));}).catch(()=>{if(live)setError('Welfare funding and expenditure history is unavailable. Refresh this portfolio to retry.');});return()=>{live=false;};},[tenantId,revision]);
 useEffect(()=>{
  let live=true;
  setFunding(null);
  getDocs(query(collection(db,'petty_cash_ledger'),where('tenantId','==',tenantId)))
   .then(snapshot=>{
    const withdrawals=snapshot.docs.flatMap(doc=>{
     const row=doc.data();
     const verifiedFunding=row.fundingPurpose==='welfare_funding_v1'&&
      (doc.id==='welfare_issue_'+row.requisitionId||doc.id==='welfare_receipt_'+row.requisitionId);
     if(!verifiedFunding&&(row.category!=='Staff Welfare'||!['withdrawal','incoming'].includes(row.type)||!belongsToManagementPettyCash(tenantId,row)))return [];
     return [{id:'petty_cash_ledger/'+doc.id,source:'petty_cash_ledger',date:typeof row.date==='string'?row.date.slice(0,10):'',
      reference:String(row.reference_number||(row.type==='withdrawal'?'Management Cash withdrawal':'Return to Management Cash')),type:verifiedFunding?(row.type==='incoming'?'Verified Welfare receipt':'Welfare funding issued'):(row.type==='withdrawal'?'Recorded Management Cash withdrawal':'Recorded return to Management Cash'),status:row.type,
      amount:recordedAmount(row.amount)}];
    });
    if(live)setFunding(withdrawals);
   }).catch(()=>{if(live)setFunding(null);});
  return ()=>{live=false;};
 },[tenantId,revision]);
 const {historicalNet,useAllocations}=welfareHistoricalBalance(rows,funding?.filter(r=>!r.type.startsWith('Verified Welfare')&&!r.type.startsWith('Welfare funding issued'))??null);
 return {rows,error,funding,historicalNet,useAllocations};
}

export function TreasuryWelfareRecords({evidence,title='Staff Welfare Fund records'}:{evidence:ReturnType<typeof useTreasuryWelfareEvidence>;title?:string}){
 const {rows,error,funding,historicalNet,useAllocations}=evidence;
 const {accounts,loading:accountLoading,error:accountError}=useManagementPaymentAccounts(true);
 const account=accounts.find(a=>a.accountId===WELFARE_ACCOUNT);
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[kind,setKind]=useState('all');
 const visible=[...(rows||[]),...(funding||[])].sort((a,b)=>b.date.localeCompare(a.date)).filter(r=>(!from||r.date>=from)&&(!to||(!!r.date&&r.date<=to))&&(kind==='all'||kind===r.source));
 return <section className="min-w-0 space-y-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
  <h3 className="font-semibold">{title}</h3><div className={treasuryGrid}>
   <TreasuryKpi title="Received Welfare cash" value={accountLoading?'Loading…':accountError?'Unavailable':account?.initialized?'UGX '+formatEodAmount(account.balanceUGX):'Reconciliation required'} icon={Users} tone="amber"/>
   <TreasuryKpi title="Historical ledger estimate" value={historicalNet!==null?'UGX '+formatEodAmount(historicalNet):'Unavailable'}
    icon={List} note={(useAllocations?'Recorded funding allocations':'Management Cash withdrawals')+' less returns and approved or completed benefits, across all dates'}/>
   <TreasuryKpi title="Matching welfare records" value={error||!rows||(from&&to&&from>to)?'Unavailable':String(visible.length)} icon={List} tone="blue" note="Recorded allocations and benefits"/>
  </div><p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Historical allocations and benefits are separate from the verified received cash balance. EOD welfare declarations are excluded.</p>
  <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">From date<input type="date" value={from} onChange={e=>setFrom(e.target.value)} className={treasuryField}/></label><label className="text-sm">To date<input type="date" value={to} onChange={e=>setTo(e.target.value)} className={treasuryField}/></label>
   <label className="text-sm">Movement<select className={treasuryField} value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All records</option><option value="petty_cash_ledger">Management Cash movements</option><option value="welfareAllocations">Funding allocations</option><option value="welfare">Benefit expenditure</option></select></label>
   <TreasuryLedgerExports filename="welfare-ledger" disabled={!!error||!visible.length||!!(from&&to&&from>to)}
    rows={()=>visible.map(r=>({Date:r.date,Reference:r.reference,Type:r.type,Status:r.status,'Recorded UGX':r.amount??'Unverified amount'}))}/>
  </div>
  {error?<p role="alert" className="text-sm text-red-800">{error}</p>:rows===null?<p className="text-sm">Loading saved records…</p>:from&&to&&from>to?<p role="alert">Choose a valid date range.</p>:<><div className="min-w-0"><table className="finance-stack-table w-full text-left text-sm text-zinc-900"><thead className="bg-zinc-50 text-zinc-600"><tr>{['Date','Record / reference','Type','Recorded UGX'].map(h=><th key={h} className="p-3">{h}</th>)}</tr></thead><tbody className="text-zinc-900">{visible.map(r=><tr key={r.id} className="border-t border-zinc-100"><td data-label="Date" className="whitespace-nowrap p-3">{r.date||'Not recorded'}</td><td data-label="Record / reference" className="p-3">{r.reference}</td><td data-label="Type" className="p-3">{r.type}</td><td data-label="Recorded UGX" className="p-3 tabular-nums">{r.amount===null?'Unverified amount':formatEodAmount(r.amount)}</td></tr>)}</tbody></table></div>{!visible.length&&<p className="py-4 text-sm text-zinc-500">No recorded funding or benefit expenditure matches these dates.</p>}</>}
 </section>;
}
