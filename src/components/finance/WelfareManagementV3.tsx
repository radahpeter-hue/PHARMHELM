import React, { useCallback, useEffect, useState } from 'react';
import { callBackend } from '../../services/backendCallable';
import { useAuth } from '../../contexts/AuthContext';
import { hasAnyRole } from '../../utils/roles';
import { createCustomFinancialPortfolio } from '../../domain/finance/portfolioFirestore';
import { registerPortfolioFunding } from '../../domain/finance/portfolioFunding';
import type { FinancialPortfolio } from '../../domain/finance/financialPortfolio';

type Employee = { id: string; name: string; branchId: string; settledUGX: number; remainingUGX: number };
type Account = { id: string; name: string; balanceUGX: number; branchId: string };
type Request = { id: string; employeeId: string; branchId: string; amountUGX: number; purpose: string; status: string };
type Management = {
  year: number; policy: { annualLimitUGX: number; status: string; revision: number } | null;
  account: { balanceUGX: number; openingBalanceUGX: number } | null;
  accounts: Account[]; employees: Employee[]; requests: Request[];
  transfers: Array<{ id: string; sourceAccountId: string; destinationAccountId: string; amountUGX: number; reference: string }>;
  settlements: Array<{ id: string; employeeId: string; amountUGX: number; status: string; requestId: string; cycleYear: number }>;
  reversals: Array<{ id: string; amountUGX: number }>;
  ledger: Array<{ id: string; amountUGX: number; deltaUGX: number; type: string; reference: string; date: string; postedBy: string }>;
};
const accountId = 'custom_welfare';
const cash = (n: number) => 'UGX ' + n.toLocaleString();
const field = 'min-h-11 w-full rounded-xl border border-zinc-300 bg-white p-2 text-zinc-900';
const action = 'min-h-11 rounded-xl bg-emerald-800 px-4 py-2 font-semibold text-white disabled:opacity-50';
const section = 'min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 space-y-3';

export function WelfareManagementV3() {
  const { profile, hasPermission, activeBranchId } = useAuth();
  const tenantId = profile?.tenantId || '';
  const branchId = profile?.branch_id || profile?.default_branch_id || activeBranchId || '';
  const canOperate = hasPermission('finance', 'operate');
  const ceo = hasAnyRole(profile, ['owner', 'CEO', 'CEO / MD']);
  const [state, setState] = useState<Management | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('');
  const [supportingReference, setSupportingReference] = useState('');
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState(accountId);
  const [reference, setReference] = useState('');
  const [limit, setLimit] = useState('');
  const [opening, setOpening] = useState('0');
  const [openingReference, setOpeningReference] = useState('');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [cycle, setCycle] = useState<number | null>(null);
  const [detail, setDetail] = useState<{
    annualLimitUGX: number; settledUGX: number; remainingUGX: number;
    history: Array<{ id: string; amountUGX: number; status: string }>;
  } | null>(null);
  const load = useCallback(async () => {
    if (!tenantId || !branchId) return;
    try {
      const result = await callBackend<{ tenantId: string; branchId: string }, Management>('getWelfareManagement', { tenantId, branchId });
      setState(result);
      setError('');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Welfare information unavailable'); }
  }, [tenantId, branchId]);
  useEffect(() => { void load(); }, [load]);
  const execute = async (work: () => Promise<unknown>, success: string) => {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try { await work(); setNotice(success); await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Operation failed. Retry with the same reference.'); }
    finally { setBusy(false); }
  };
  const request = (name: string, data: Record<string, unknown>) =>
    callBackend(name, { tenantId, branchId, ...data });
  const register = async () => {
    let portfolio: FinancialPortfolio;
    const existing = state?.account;
    if (existing) return;
    const now = new Date().toISOString();
    // A failed account opening leaves a harmless registry record. A retry uses
    // the same canonical ID, never creates a second Welfare balance.
    try {
      portfolio = await createCustomFinancialPortfolio({ id: accountId, tenantId, name: 'Staff Welfare Fund',
        description: 'Authoritative Welfare portfolio', classification: 'restricted_internal_fund',
        scope: { kind: 'organisation' }, currency: 'UGX', origin: 'custom',
        supportsChildAccounts: false, allowsTransfersIn: true, allowsTransfersOut: true,
        createdBy: profile!.uid, createdAt: now });
    } catch {
      portfolio = { id: accountId, tenantId, name: 'Staff Welfare Fund', description: 'Authoritative Welfare portfolio',
        classification: 'restricted_internal_fund', scope: { kind: 'organisation' }, currency: 'UGX', origin: 'custom',
        status: 'active', supportsChildAccounts: false, allowsTransfersIn: true, allowsTransfersOut: true,
        createdBy: profile!.uid, updatedBy: profile!.uid, createdAt: now, updatedAt: now };
    }
    await registerPortfolioFunding({ portfolio, actorId: profile!.uid, name: 'Staff Welfare Fund',
      openingBalanceUGX: Number(opening), reconciliationReference: openingReference });
  };
  if (!tenantId || !branchId) return <p role="alert">Assigned branch and tenant are required.</p>;
  const employees = state?.employees.filter(e => (!branchFilter || e.branchId === branchFilter) && `${e.name} ${e.id} ${e.branchId}`.toLowerCase().includes(search.toLowerCase())) || [];
  const selected = state?.employees.find(e => e.id === employeeId);
  const funding = state?.transfers.filter(t => t.destinationAccountId === accountId).reduce((n, t) => n + t.amountUGX, 0) || 0;
  const outgoing = state?.transfers.filter(t => t.sourceAccountId === accountId).reduce((n, t) => n + t.amountUGX, 0) || 0;
  const spent = state?.settlements.filter(s => s.status === 'settled').reduce((n, s) => n + s.amountUGX, 0) || 0;
  const targetBank = destination.startsWith('bank_');
  return <div className="min-w-0 space-y-5 text-zinc-900">
    <header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">Welfare Management</h2>
      <button className="min-h-11 rounded-xl border px-3" onClick={() => void load()}>Refresh</button></header>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    {!state ? <p>Loading Welfare records…</p> : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[['Welfare Fund balance', state.account ? cash(state.account.balanceUGX) : 'Opening reconciliation required'],
          ['Funding received', cash(funding)], ['Settled expenditure', cash(spent)], ['Transfers out', cash(outgoing)],
          ['Annual limit per employee', state.policy ? cash(state.policy.annualLimitUGX) : 'Policy required'],
          ['Cycle and policy', `${state.year} · ${state.policy?.status || 'Not configured'}`]].map(([label, value]) =>
          <div className={section} key={label}><div className="text-sm text-zinc-600">{label}</div><strong className="break-words text-xl">{value}</strong></div>)}
      </div>
      {ceo && !state.account && <form className={section} onSubmit={event => { event.preventDefault(); void execute(register, 'Welfare account opening registered.'); }}>
        <h3 className="font-bold">Establish one reconciled Welfare Fund account</h3>
        <p className="text-sm">Enter the verified opening balance and its source reference. An opening is permanent; later funding uses Treasury transfers.</p>
        <div className="grid gap-3 sm:grid-cols-2"><label>Verified opening (UGX)<input className={field} type="number" min="0" step="1" required value={opening} onChange={e => setOpening(e.target.value)} /></label>
          <label>Reconciliation reference<input className={field} minLength={5} required value={openingReference} onChange={e => setOpeningReference(e.target.value)} /></label></div>
        <button disabled={busy} className={action}>Register reconciled account</button>
      </form>}
      {ceo && <form className={section} onSubmit={event => { event.preventDefault(); void execute(() => request('configureWelfarePolicy', {
        annualLimitUGX: Number(limit), status: 'active', key: crypto.randomUUID() }), 'Annual Welfare policy saved.'); }}>
        <h3 className="font-bold">Organization Welfare policy</h3><p className="text-sm">Calendar year in Africa/Kampala. A lower limit keeps past expenditure and shows zero remaining when already exceeded.</p>
        <label>Annual maximum per employee (UGX)<input className={field} type="number" min="1" step="1" required value={limit} onChange={e => setLimit(e.target.value)} placeholder={String(state.policy?.annualLimitUGX || '')} /></label>
        <button disabled={busy} className={action}>Save policy</button>
      </form>}
      {canOperate && state.account && <form className={section} onSubmit={event => { event.preventDefault(); void execute(() => request('transferWelfare', {
        sourceAccountId: source, destinationAccountId: destination, amountUGX: Number(amount), reference, key: reference.replace(/[^A-Za-z0-9_-]/g, '_') }), 'Treasury transfer posted.'); }}>
        <h3 className="font-bold">Fund Welfare or transfer out</h3>
        <div className="grid gap-3 sm:grid-cols-2"><label>Source account<select className={field} required value={source} onChange={e => { setSource(e.target.value); setDestination(e.target.value === accountId ? '' : accountId); }}>
          <option value="">Select account</option><option value={accountId}>Staff Welfare Fund</option>{state.accounts.map(a => <option key={a.id} value={a.id}>{a.name} · {cash(a.balanceUGX)}</option>)}</select></label>
          <label>Destination account{targetBank && ' (specific Bank account)'}<select className={field} required value={destination} onChange={e => setDestination(e.target.value)}>
            <option value="">Select destination</option>{source !== accountId && <option value={accountId}>Staff Welfare Fund</option>}
            {source === accountId && state.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
          <label>Amount (UGX)<input className={field} type="number" min="1" step="1" required value={amount} onChange={e => setAmount(e.target.value)} /></label>
          <label>Unique transfer reference<input className={field} minLength={5} required value={reference} onChange={e => setReference(e.target.value)} /></label></div>
        <button disabled={busy || !source || !destination || source === destination} className={action}>Post internal transfer</button>
      </form>}
      {canOperate && state.policy?.status === 'active' && <form className={section} onSubmit={event => { event.preventDefault(); void execute(() => request('requestWelfareExpense', {
        employeeId, amountUGX: Number(amount), purpose, supportingReference, requestId: crypto.randomUUID() }), 'Expenditure sent for independent approval.'); }}>
        <h3 className="font-bold">Record Welfare expenditure</h3><div className="grid gap-3 sm:grid-cols-2">
          <label>Eligible employee<select className={field} required value={employeeId} onChange={e => setEmployeeId(e.target.value)}><option value="">Select employee</option>
            {state.employees.map(e => <option value={e.id} key={e.id}>{e.name} · {e.branchId}</option>)}</select></label>
          <div className="text-sm">{selected ? `Annual limit ${cash(state.policy.annualLimitUGX)} · Settled ${cash(selected.settledUGX)} · Remaining ${cash(selected.remainingUGX)}` : 'Select an employee to see remaining entitlement.'}</div>
          <label>Amount (UGX)<input className={field} type="number" min="1" step="1" required value={amount} onChange={e => setAmount(e.target.value)} /></label>
          <label>Purpose<input className={field} required maxLength={500} value={purpose} onChange={e => setPurpose(e.target.value)} /></label>
          <label>Supporting reference (if applicable)<input className={field} maxLength={200} value={supportingReference} onChange={e => setSupportingReference(e.target.value)} /></label></div>
        <p className="text-sm">Available Welfare balance: {cash(state.account?.balanceUGX || 0)}. Approval does not spend money; settlement rechecks both balances.</p>
        <button disabled={busy || !state.account} className={action}>Submit for approval</button>
      </form>}
      <section className={section}><h3 className="font-bold">Expenditure requests</h3><div className="grid gap-2">{state.requests.map(r => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
        <div><strong>{state.employees.find(e => e.id === r.employeeId)?.name || r.employeeId}</strong> · {cash(r.amountUGX)} · {r.status}<p>{r.purpose}</p></div>
        <div className="flex flex-wrap gap-2">{canOperate && r.status === 'pending_approval' && <button className={action} disabled={busy} onClick={() => void execute(() => request('approveWelfareExpense', { requestId: r.id }), 'Request approved.')}>Approve</button>}
        {canOperate && r.status === 'approved' && <button className={action} disabled={busy} onClick={() => void execute(() => request('settleWelfareExpense', { requestId: r.id, key: r.id }), 'Welfare expenditure settled.')}>Settle</button>}
        {canOperate && r.status === 'settled' && <button className="min-h-11 rounded-xl border px-3" disabled={busy} onClick={() => { const reason = window.prompt('Reason for financial reversal'); if (reason) void execute(() => request('reverseWelfareExpense', { requestId: r.id, reason }), 'Welfare expenditure reversed.'); }}>Reverse</button>}</div></div>)}
        {!state.requests.length && <p className="text-sm text-zinc-600">No expenditure requests.</p>}</div></section>
      <section className={section}><h3 className="font-bold">Employee Welfare Register</h3><div className="grid gap-2 sm:grid-cols-2"><input className={field} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, ID or branch" />
        <select className={field} aria-label="Filter employee branch" value={branchFilter} onChange={e => setBranchFilter(e.target.value)}><option value="">All authorized branches</option>{[...new Set(state.employees.map(e => e.branchId))].sort().map(id => <option key={id} value={id}>{id}</option>)}</select></div>
        <div className="grid gap-2 sm:grid-cols-2">{employees.map(e => <button key={e.id} className="rounded-xl border p-3 text-left text-sm" onClick={async () => {
          try { setDetail(await callBackend('getWelfareSnapshot', { tenantId, branchId: e.branchId, employeeId: e.id, cycleYear: cycle || state.year }) as typeof detail); setEmployeeId(e.id); }
          catch (failure) { setError(failure instanceof Error ? failure.message : 'History unavailable'); }
        }}><strong>{e.name}</strong> · {e.id}<p>{e.branchId} · Limit {cash(state.policy?.annualLimitUGX || 0)} · Spent {cash(e.settledUGX)} · Remaining {cash(e.remainingUGX)}</p>
        <p>{state.policy?.annualLimitUGX ? Math.min(100, Math.round(100 * e.settledUGX / state.policy.annualLimitUGX)) : 0}% used · View history</p></button>)}</div>
        <label>Historical cycle<input className={field} type="number" min="2020" max={state.year} value={cycle || state.year} onChange={e => setCycle(Number(e.target.value))} /></label>
        {detail && <div className="rounded-xl bg-zinc-50 p-3 text-sm"><strong>Employee history · {employeeId}</strong><p>Limit {cash(detail.annualLimitUGX)} · Settled {cash(detail.settledUGX)} · Remaining {cash(detail.remainingUGX)}</p>
          {detail.history.map(h => <p key={h.id}>{h.id} · {cash(h.amountUGX)} · {h.status}</p>)}</div>}
      </section>
      <section className={section}><h3 className="font-bold">Welfare financial ledger</h3><p className="text-sm">Reconciled opening: {cash(state.account?.openingBalanceUGX || 0)}</p>
        <div className="grid gap-2">{state.ledger.map(row => <div className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm" key={row.id}>
          <span>{row.date || 'Posted'} · {row.type} · {row.reference} · {row.postedBy}</span>
          <strong>{row.deltaUGX >= 0 ? '+' : '−'}{cash(Math.abs(row.deltaUGX))}</strong></div>)}</div>
      </section>
    </>}
  </div>;
}
