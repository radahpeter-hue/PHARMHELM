# Level 2 completion certificate and evidence register (8 December 2026)

Baseline `main` 754284e39934832edcd6cf9c86181b2c29937fa2. Branch `feature/trusted-backend-level2`, PR #138. Reproduce: `npm ci && npm run typecheck && npm run build && npm test`; `npm ci --prefix functions && npm test --prefix functions && npm run test:emulator --prefix functions`. The last command requires an environment permitting Firebase emulator Unix sockets; GitHub CI is the recorded execution environment. No hosted Functions, Blaze, data, rules or production transaction path changed.

| Deliverable | Status at closeout | Evidence / precise limit |
| --- | --- | --- |
| D1 Functions project; D2 Admin SDK; D3 emulators | Implemented and tested | `functions/package.json`, `infrastructure/admin.ts`, `firebase.json`, CI callable test. |
| D4 frontend callable transport | Implemented, unused | `src/services/backendCallable.ts`; no production call site. |
| D5 actor; D6 tenant/branch; D7 roles | Tested for synthetic actor | `security/actor.ts`; callable tests for tenant, branch, primary/secondary/custom roles and immediate revocation. Owner-email/token bootstrap exception remains a per-operation migration decision. |
| D8 maker-checker | Helper unit tested | `requireChecker`; operation-specific approval provenance remains with each migrated workflow. |
| D9 validation/errors | Implemented for probes | `validation.ts`, callable error mapping; operation schemas belong to operation migrations. |
| D10 App Check/abuse | Infrastructure implemented | `hostedCallableOptions` enforces App Check; transactional rate cap tested in emulator. Hosted provider/IAM unverified. |
| D11 posting; D12 Admin transactions | Synthetic implementation tested | `finance/posting.ts`; existing account/ledger document shapes, registry validation, business hook before writes. Charge and Bank routing remain operation-specific. |
| D13 idempotency; D14 audit | Synthetic implementation tested | Scoped key/hash and source claim; deterministic ledger/audit creates in one transaction; client direct-write negatives. Hosted rules/IAM still unverified. |
| D15 parity matrix | Completed for shared security capability | `SECURITY-PARITY.md`; operation-level role exceptions explicitly gated. |
| D16 unit/integration; D17 CI | Implemented and run | `functions/tests/*`, `.github/workflows/trusted-backend-level2.yml`; no CI production credentials/deploy. |
| D18 rules baseline | Locally certified | Authored 285431, generated 140620, local stripped AST 249984; unchanged, not hosted executable certification. |
| D19 hosted cost/IAM checklist; D20 Level 1 blockers | Documented, external verification pending | `READINESS.md`. Owner action and Firebase read-only access below. |
| D21 writer/cutover register | Completed for named shared finance and Welfare routes | `FINANCIAL-WRITER-INVENTORY.md`; generic runtime path and privileged scripts explicitly called out. No broad direct-write retirement. |
| D22 Level 3 blueprint | Completed as an implementation boundary | `LEVEL3-ACCEPTANCE.md`, `READINESS.md` and `POSTING-BOUNDARY.md`; real Welfare business settlement remains Level 3. |
| D23 effort | Measured tests, hours unmeasured | No timesheet; original ~100 engineer-hour estimate cannot be compared honestly. |
| D24 completion report | Complete | This document and `READINESS.md`; local foundation verdict below; hosted certification remains a separate gate. |

## Shared foundation verdict

The shared backend foundation can support a *new, operation-specific* Welfare settlement in local emulator testing with transactional employee/policy/cycle reads supplied through `prepareBusiness`, an atomic account debit, ledger, expense row, source uniqueness, audit and idempotency. The synthetic expense hook does not claim the real Welfare category, maker-checker, entitlement, year rollover, portal or P&L acceptance is implemented. Those are Level 3 business operations. No client can call `postFinancial` as an arbitrary hosted function.

The existing general `cashTransfers` matches at rules lines 1079 and 4073, generic `firestoreService`, POS Welfare, Management Expenses and account/ledger client writers are real alternative routes. Existing Welfare rules suite passed locally. Its separate `WELFARE_BASELINE_PROBE=1` attempted an unbacked generic transfer and was **denied** with `PERMISSION_DENIED`; this proves that specific attempt is blocked, not that all generic routes are closed. Current Level 2 does **not** make shared accounts exclusively backend-owned. The smallest coherent pilot boundary is new backend-only policy/employee-cycle/settlement evidence plus the Management Expenses and Treasury source-specific routes that can fund or expense the Welfare portfolio; the POS legacy Welfare writer remains a separate reconciliation dependency. Level 3 must use deterministic Welfare source references, fail-closed policy and employee-cycle records, and tests proving generic expenses/transfers and legacy POS cannot create/consume those records. Full shared account/ledger client-write retirement requires a coordinated Finance/POS migration. Do not call the Welfare pilot production-safe until those tests pass.

## Level 2 completion decision

**COMPLETE AND LOCALLY CERTIFIED** as the inactive, reusable backend foundation. Sublevels 2.1 (Functions/Admin/emulators/callable transport), 2.2 (transactional actor, tenant, branch, role, maker-checker, validation and abuse infrastructure), 2.3 (internal atomic posting, classification, idempotency and audit) and 2.4 (synthetic integration, regression, rules baseline and CI) have passed their foundation-specific evidence gates. No remaining locally actionable foundation implementation or testing deficiency was found in D1–D24. The certified scope is deliberately limited to the synthetic harness and shared primitives. It does not certify a Welfare settlement, an operation-specific role grant, hosted behavior, live balances, or production direct-write exclusivity.

Final reviewed branch head before this documentation correction: `8ac938663348aa6bc0141e04272b2445801dc0e4`; GitHub Actions run [48058370257](https://github.com/radahpeter-hue/PHARMHELM/actions/runs/48058370257) succeeded. After this correction, record the new head and CI outcome on PR #138. Existing frontend application tests: 956 passed. Backend unit suites: four. Backend emulator integration suites: two. Existing Welfare rules emulator regression: passed. Authored rules 285,431 bytes, generated 140,620 bytes and local stripped AST 249,984 bytes, all unchanged. CI skips two unrelated manually triggered staff-maintenance workflows; these are not failed checks. Precise engineering hours were not logged, so no measured hour total is asserted.

Level 3 must prove the actual Welfare operation and coordinated writer boundary against generic Treasury, Management Expenses, POS and account/ledger paths before that operation is activated. Its mandatory tests and decision points are in `LEVEL3-ACCEPTANCE.md`. The fact that the operation does not exist at Level 2 cannot fail this foundation certificate. The hosted and production prerequisites remain separately mandatory in `DEPLOYMENT-PREREQUISITES.md`.

**Merge recommendation:** PR #138 is ready for owner review and merge *as inactive foundation infrastructure*, subject to final CI success on this documentation commit and normal branch protections. Merging does not authorize deploying Functions, enabling backend execution for existing transactions, changing production rules, starting Welfare settlement in production, or upgrading billing. Existing Hosting behavior should be checked against the repository workflow during the owner review; this PR introduces no production callable export.

## Owner or infrastructure intervention before hosted release

1. Grant read-only Firebase/Google Cloud access to named Firestore database metadata, deployed rules release and Hosting release/site mapping for project `gen-lang-client-0911422817` and database `ai-studio-f7d8654b-e089-425a-a506-38159afe1e75`. This resolves region, active rules and served-bundle discrepancy. No deploy permission is needed to investigate.
2. Supply backup/restore evidence and authorized read-only reconciled account, ledger and inventory snapshots, or authorize an operator with such access to run read-only reconciliation. No Martin Pharma record is modified by this closeout.
3. Before the first hosted backend deployment, explicitly authorize Blaze and the staging/project billing setup, Functions region and runtime/deploy IAM service identities, App Check provider, secret access and cost controls. Nothing in this PR activates them.

**Scope limit:** Full legacy permission parity and direct-write exclusivity are mandatory at each operation's cutover; they have not been silently assumed here. Hosted deployment and rules retirement remain blocked independently of this local certificate.
