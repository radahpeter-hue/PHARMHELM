import React, { useEffect, useState } from 'react';
import { callBackend } from '../../services/backendCallable';
import { useAuth } from '../../contexts/AuthContext';
import { hasAnyRole } from '../../utils/roles';

export function WelfarePolicySettings() {
  const { profile } = useAuth();
  const tenantId = profile?.tenantId, branchId = profile?.branch_id || profile?.default_branch_id;
  const allowed = hasAnyRole(profile, ['owner', 'CEO', 'CEO / MD']);
  const [limit, setLimit] = useState('');
  const [status, setStatus] = useState('active');
  const [current, setCurrent] = useState<{ annualLimitUGX: number; status: string; revision: number } | null>(null);
  const [history, setHistory] = useState<Array<{ revision: number; annualLimitUGX: number; status: string; updatedBy: string; updatedAt: string }>>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!allowed || !tenantId || !branchId) return;
    let live = true;
    callBackend<{ tenantId: string; branchId: string }, { policy: typeof current; policyHistory: typeof history }>('getWelfareManagement', { tenantId, branchId })
      .then(row => { if (live) { setCurrent(row.policy); setHistory(row.policyHistory); } }).catch(() => { if (live) setMessage('Welfare policy is unavailable.'); });
    return () => { live = false; };
  }, [allowed, tenantId, branchId]);
  if (!allowed) return null;
  return <form className="rounded-2xl border border-zinc-200 bg-white p-5" onSubmit={async event => {
    event.preventDefault(); if (!tenantId || !branchId || busy) return;
    setBusy(true); setMessage('');
    try {
      await callBackend('configureWelfarePolicy', { tenantId, branchId, annualLimitUGX: Number(limit), status, key: crypto.randomUUID() });
      const updated = await callBackend<{ tenantId: string; branchId: string }, { policy: typeof current; policyHistory: typeof history }>('getWelfareManagement', { tenantId, branchId });
      setCurrent(updated.policy); setHistory(updated.policyHistory);
      setMessage('Organization Welfare policy saved. Historical settled expenditure remains intact.');
    } catch (failure) { setMessage(failure instanceof Error ? failure.message : 'Unable to save Welfare policy.'); }
    finally { setBusy(false); }
  }}>
    <h3 className="font-bold">Welfare Fund policy</h3>
    <p className="my-2 text-sm text-zinc-600">Annual calendar year limit for all employees. Current: {current ? `UGX ${current.annualLimitUGX.toLocaleString()} · ${current.status} · revision ${current.revision}` : 'Not configured'}.</p>
    <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Annual maximum expenditure (UGX)
      <input className="mt-1 min-h-11 w-full rounded-xl border p-2" type="number" min="1" step="1" required value={limit} onChange={e => setLimit(e.target.value)} /></label>
      <label className="text-sm">Policy status<select className="mt-1 min-h-11 w-full rounded-xl border p-2" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="active">Active</option><option value="suspended">Suspend new settlements</option></select></label></div>
    <button disabled={busy} className="mt-3 min-h-11 rounded-xl bg-emerald-800 px-4 font-semibold text-white">Save Welfare policy</button>
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    <div className="mt-5 space-y-2"><h4 className="font-semibold">Policy change history</h4>
      {history.map(row => <p key={row.revision} className="break-words border-t pt-2 text-sm">Revision {row.revision} · UGX {row.annualLimitUGX.toLocaleString()} · {row.status} · {row.updatedAt} · Officer {row.updatedBy}</p>)}
      {!history.length && <p className="text-sm text-zinc-600">No recorded changes.</p>}</div>
  </form>;
}
