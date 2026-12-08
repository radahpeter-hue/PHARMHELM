/** Offline counterfactual: remove client writes and now-unreachable local validators.
 * Never deploy these outputs. Shared/wildcard grants and backend parity remain to verify.
 * Usage: node scripts/audit-backend-rules-recovery.mjs authored.rules /tmp/audit-rules
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { compactRuleSymbols, wrapReleaseColumns, RELEASE_RULE_OPTIONS } from './build-firestore-release-rules.mjs';

const input = process.argv[2], directory = process.argv[3];
if (!input || !directory) throw Error('Provide authored rules and output directory');
mkdirSync(directory, { recursive: true });
const authored = readFileSync(input, 'utf8');

// Lexer keeps braces and semicolons in quoted strings and comments from affecting parsing.
function mask(source) {
  return source.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, token => ' '.repeat(token.length));
}
function endBlock(source, start) {
  const safe = mask(source); let depth = 0;
  for (let i = start; i < safe.length; i++) {
    if (safe[i] === '{') depth++;
    if (safe[i] === '}' && !--depth) return i + 1;
  }
  throw Error('Unbalanced rules block');
}
const clusters = {
  welfare: ['welfare_records','welfare','welfareAllocations'],
  treasury: ['finance_transfers_v1','finance_payment_accounts','finance_portfolios_v1','banking_records','petty_cash_ledger','cashTransfers'],
  expenses: ['management_expenses','branch_expenses','cash_requisitions','financial_posting_audit'],
  receivables: ['credit_receivables','finance_receivable_settlements_v1','client_credit_ledger','creditPayments'],
  payroll: ['finance_payroll_batches_v1','finance_payroll_lines_v1','finance_payroll_days_v1','finance_payroll_events_v1'],
  pos: ['pos_sale_revision_requests','pos_checkout_attempts','pos_transaction_outbox','pos_payments','sales','pos_credit_reversals','pos_welfare_reversals','pos_quotation_reversals'],
  stock: ['stock_order_lines','product_batches','products','operational_inventory'],
  procurement: ['purchase_orders','procurement_invoices','supplier_payables','stock_orders','stock_order_lines'],
  operations: ['operational_transfers','operational_transfer_lines','operational_inventory_movements','operational_inventory_usage','grn_records','operational_grn_lines','transfer_invoices','transfer_invoice_lines','inventoryMovementEvents','inventoryTransferReservations'],
  people: ['staff','hr_roles','attendance','leave_requests','advance_requests','hiring_applications','appraisals','clients'],
  compliance: ['quarantine_logs','recalls','controlled_drug_register','audit_logs','fridge_temp_logs'],
  logistics_marketing: ['vehicles','trips','fuel_logs','maintenance_logs','marketing_expenses','campaigns'],
  settings: ['platform_users','tenants','branches','role_realms_of_operation','system_settings'],
};
const scenarios = {
  A: ['welfare'], B: ['welfare','treasury'], C: ['welfare','treasury','expenses','receivables','payroll'],
  D: ['welfare','treasury','expenses','receivables','payroll','pos'],
  E: ['welfare','treasury','expenses','receivables','payroll','pos','stock','procurement'],
  F: ['welfare','treasury','expenses','receivables','payroll','pos','stock','procurement','operations','people','compliance','logistics_marketing','settings'],
  G: ['welfare','treasury','expenses','receivables','payroll','pos','stock','procurement','operations','people','compliance','logistics_marketing','settings'],
};
function reducedMatch(header, body) {
  if (/\bmatch\s+\//.test(mask(body))) return null; // nested scopes need separate analysis
  const safe = mask(body);
  const grants = [...safe.matchAll(/\ballow\s+(get|list|read|write|create|update|delete)(?:\s*,\s*(?:get|list|read|write|create|update|delete))*\s*:\s*if\s*[^;]*;/g)]
    .map(m => ({ text: body.slice(m.index, m.index + m[0].length), start: m.index, end: m.index + m[0].length }));
  if (!grants.length) return null;
  const retained = grants.flatMap(g => {
    const methods = g.text.match(/^allow\s+([\w,\s]+):/)[1].split(',').map(x => x.trim());
    if (methods.includes('read') || methods.includes('get') || methods.includes('list')) {
      if (methods.includes('write') || methods.includes('create') || methods.includes('update') || methods.includes('delete')) {
        return [g.text.replace(/^allow\s+[\w,\s]+:/, `allow ${methods.filter(m => ['read','get','list'].includes(m)).join(', ')}:`)];
      }
      return [g.text];
    }
    return [];
  });
  const functions = [...safe.matchAll(/\bfunction\s+(\w+)\s*\([^)]*\)\s*\{/g)].map(m => ({ name:m[1], start:m.index, end:endBlock(body, m.index + m[0].length - 1) }));
  const needed = new Set(); let combined = retained.join(' ');
  for (let round=0; round<functions.length; round++) {
    let changed = false;
    for (const f of functions) if (!needed.has(f.name) && new RegExp(`(?<![.\\w])${f.name}\\s*\\(`).test(mask(combined))) {
      needed.add(f.name); combined += ' ' + body.slice(f.start, f.end); changed = true;
    }
    if (!changed) break;
  }
  const keep = functions.filter(f => needed.has(f.name)).map(f => body.slice(f.start, f.end));
  return `${header}{ ${keep.join(' ')} ${retained.join(' ')} allow write: if false; }`;
}
function transform(targets) {
  const safe = mask(authored), replacements = [], matched = [];
  for (const m of safe.matchAll(/\bmatch\s+\/([A-Za-z_][A-Za-z_0-9]*)\/\{[A-Za-z_][A-Za-z_0-9]*\}\s*\{/g)) {
    if (!targets.has(m[1])) continue;
    const end = endBlock(authored, m.index + m[0].length - 1);
    const body = authored.slice(m.index+m[0].length,end-1);
    const replacement = reducedMatch(authored.slice(m.index,m.index+m[0].length-1),body);
    if (!replacement) continue;
    replacements.push({ from:m.index,to:end,text:replacement }); matched.push(m[1]);
  }
  let result = authored;
  for (const r of replacements.sort((a,b)=>b.from-a.from)) result=result.slice(0,r.from)+r.text+result.slice(r.to);
  return {source:result, matched};
}
function write(name, targets) {
  const {source,matched}=transform(new Set(targets));
  const release=wrapReleaseColumns(compactRuleSymbols(source,RELEASE_RULE_OPTIONS))+'\n';
  writeFileSync(`${directory}/${name}.authored.rules`,source);
  writeFileSync(`${directory}/${name}.release.rules`,release);
  console.log(JSON.stringify({name,requested:targets,matched,authoredBytes:Buffer.byteLength(source),releaseBytes:Buffer.byteLength(release)}));
}
write('baseline',[]);
for (const [name, targets] of Object.entries(clusters)) write(name,targets);
for (const [name, names] of Object.entries(scenarios)) write(name,[...new Set(names.flatMap(n=>clusters[n]))]);
