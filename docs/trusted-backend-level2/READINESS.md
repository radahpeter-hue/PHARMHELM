# Level 2 readiness register (8 December 2026)

## Tested scope and verdict

**COMPLETE AND LOCALLY CERTIFIED for the inactive shared foundation.** CI run [48058370257](https://github.com/radahpeter-hue/PHARMHELM/actions/runs/48058370257) passed frontend/backend builds, 956 existing unit tests, four backend unit tests, authenticated security and financial emulator tests, existing Welfare rules regression, direct client denial on backend-owned evidence paths and unchanged local rules capacity. The shared financial writer inventory and security parity mapping are in `FINANCIAL-WRITER-INVENTORY.md`, `SECURITY-PARITY.md` and `CLOSEOUT.md`. Existing generic financial client routes remain: Welfare-specific bypass exclusion is a mandatory Level 3 acceptance gate, documented in `LEVEL3-ACCEPTANCE.md`. Hosted and production gates are in `DEPLOYMENT-PREREQUISITES.md`.

| Sublevel | Locally verified | Scope remaining |
| --- | --- | --- |
| 2.1 | Node 22 TypeScript build, demo-only Admin/Auth/Firestore/Functions, test-only callable, frontend transport | Complete locally; hosted region and IAM are deployment prerequisites. |
| 2.2 | Live-emulator actor, tenant, branch, primary/secondary/custom roles, same-token role revocation/disable, input, rate cap; maker-checker unit | Complete for shared capabilities; legacy owner-email/token exception is an operation-specific migration decision. |
| 2.3 | Atomic UGX debit/credit and expense stage, registry status, deterministic IDs, idempotency, source uniqueness, account balance, concurrent spend and audit | Complete for shared primitives; charges, authorized operation reversals, legacy reconciliation and Welfare/P&L categorization belong to operation cutover. |
| 2.4 | 956 existing unit tests; four backend unit tests; two emulator integration tests; finance/Welfare writer map, existing Welfare rules suite and local AST check green | Complete locally; Welfare bypass proof is Level 3, hosted evidence is a separate deployment prerequisite. |

Starting main `754284e39934832edcd6cf9c86181b2c29937fa2`; Level 1 audit is draft PR #137. Original Level 1 estimate ~100 hours was not measured here; no precise engineer-hours can be inferred from wall time. Production Spark plan has not been changed and no backend deployed.

## Rules baseline

Generated a temporary copy with `node scripts/build-firestore-release-rules.mjs <copy>` and compiled with `java -cp ~/.cache/firebase/emulators/cloud-firestore-emulator-v1.20.2.jar scripts/RulesCapacityMeasure.java <copy>`: authored 285,431 bytes; generated 140,620 bytes; stripped local AST 249,984 bytes. All three equal the Level 1 baseline; net change zero. Internal 250,000 byte proxy has 16 bytes headroom. Hosted rules size and active rules remain unverified.

## Outstanding production blockers

| Issue | Status and required evidence |
| --- | --- |
| Hosting bundle `f40f3a3` versus deployment `754284e` | Unresolved; inspect authenticated Hosting release/site mapping and served artifact, no deployment for diagnosis. |
| Active rules HTTP 403 | Unresolved; authorized read-only access to named database release required. |
| Firestore region | Unverified; inspect named database metadata before selecting Functions region. Current local `us-central1` is a placeholder. |
| Backup status | Unverified; owner/project operator must supply backup and restore evidence before cutover. |
| Financial and inventory reconciliation | Unverified; compare existing account and stock movements with balances before switching writers. |
| Complete production operation writer paths | Level 2 source inventory completed in `FINANCIAL-WRITER-INVENTORY.md`; dynamic routes and scripts are identified. Verify actual deployed jobs and every Level 3 affected collection during operation cutover. |
| Hosted rules capacity | Unverified; must certify generated candidate on hosted service after approved cutover plan. |

## Welfare operation cutover matrix (Level 3 dependencies)

| Collection | Existing client writers identified | Existing rules match | Planned backend role and write gate |
| --- | --- | --- | --- |
| `finance_portfolios_v1` | `portfolioFirestore.ts`, portfolio registration | `firestore.rules:4327` | Welfare portfolio registry; retain existing client writers until Treasury cluster migration. |
| `finance_payment_accounts` | `portfolioTransferService.ts`, `managementCashPosting.ts`, `portfolioFundingService.ts`, `branchExpensePayment.ts`, `supplierPaymentPosting.ts`, `payrollFinanceService.ts`, EOD and receivables | `:1023` | Shared posting reads/writes; do not deny direct writes until all legitimate writers migrated and negative tests pass. |
| `finance_transfers_v1` | `portfolioTransferService.ts` | `:4252` | Future Treasury backend adapter; no Level 2 replacement yet. |
| `banking_records`, `petty_cash_ledger` | Treasury, management cash, supplier/receivable, payroll and EOD services | `:2222`, `:2112` | Shared posting uses current movement collections; do not close existing writers. |
| `management_expenses`, `branch_expenses` | Payroll, management expense and POS welfare/revision services | `:2296`, `:2156` | Level 3 operation-specific expense/P&L posting; current backend evidence does not integrate P&L. |
| `staff`, `welfare`, `welfare_records` | HR, POS welfare posting and receipt revision; older allocations are historical | `:1397`, `:4070`, `:4113` | Staff read inside settlement; isolate new employee-cycle records from legacy POS welfare. |
| Welfare policy, employee-cycle counter, backend audit/idempotency | New, exact collection names pending Level 3 specification | No dedicated match yet; overlapping wildcard rules must be checked | Introduce narrow pilot paths and deny client writes after exhaustive overlap tests. |

## Level 3 implementation and exit criteria

Use `resolveActor`, `authorizeBranch`, `authorizeOperation`, `verifiedUid`, `postFinancial`, and deterministic source/idempotency/audit records. Implement an operation-specific welfare settlement with a policy and cycle derived from Africa/Kampala server time, employee validation, annual cumulative counter read and write in the same transaction, entitlement and fund balance check, existing Management Expenses/P&L posting once, authorized reversal, and synthetic concurrent settlement tests. Add an approved Treasury adapter and reconcile legitimate direct writers before any account/ledger write retirement. Never restore allocation/requisition/recall architecture. See `LEVEL3-ACCEPTANCE.md` for mandatory bypass and security parity tests. Local Level 3 work can proceed under Spark after the Level 2 merge decision; hosted Functions require separate owner authorization and billing/IAM prerequisites.

## Hosted safeguards to prepare, not activate

Confirm a staging project, named Firestore database region, least-privilege runtime identity and separate keyless deploy identity; grant App Check token verification permission; configure web App Check provider; use project-scoped secret management and monitoring. Hosted operation defaults in code are min instances 0, max instances 2, concurrency 10, timeout 30 seconds, memory 256 MiB; review load and failure behavior before use. Configure billing budgets and notifications, examine available service-specific Cloud Functions spending caps, artifact cleanup, logging retention, abuse alerts and an emergency stop procedure. Alerts alone do not pause services, and a service-specific cap is not a universal project hard cap. See [Firebase billing documentation](https://firebase.google.com/docs/projects/billing/avoid-surprise-bills), [Functions management](https://firebase.google.com/docs/functions/manage-functions), and [App Check](https://firebase.google.com/docs/app-check/cloud-functions). No payment method or Blaze eligibility was verified.
