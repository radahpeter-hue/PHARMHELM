# Level 12 rules-size progress

All sizes below are local stripped emulator AST estimates. Exact hosted executable size was not returned for the deployed baseline. Source bytes are separate.

| Checkpoint | Previous estimate | New estimate | Delta | Validation |
| --- | ---: | ---: | ---: | --- |
| Fresh main baseline | historical 249605 | 249605 | 0 | Fresh emulator compiler measurement |
| Funding, allocation, recall and utilization | 249605 | 268044 | +18439 | Funding stages passed; initial employee-create runtime bug subsequently fixed |
| Transfer extension | 268044 | 269388 | +1344 | Transfer runtime budget required removing redundant linked validation |
| Optional-field-reader experiment | 269388 | 267944 | -1444 | Exact candidate certification and authorization equivalence still required |
| Smaller arrays and specialized paths | 267944 | 271326 | +3382 | Rejected experiment; not the release generator |

The current hardening candidate includes additional field allowlists and active-account checks. Remeasure before any release claim. Hosted certification and required CI are blocking, not optional. No rules release was activated.

## 2 December 2026: runtime failure isolation

Starting PR head: `4a21c93e58f21d57f0bdd58891591c3018a3c8b5`.
The complete Treasury transfer suite passes authored rules but fails generated rules at charged Branch Cash Sales to Bank (`BCS-BANK-001`). A controlled generator-option comparison isolated a passing combination: retain direct field access inside `finance_transfers_v1` and disable release memoization. No authorization predicate, collection grant or transaction validation was removed.

| Candidate | Previous local estimate | New local estimate | Delta | Outcome |
| --- | ---: | ---: | ---: | --- |
| Fresh measurement of PR head 4a21c93 | — | 269946 | — | Treasury runtime failure reproduced |
| Direct transfer fields and release memoization disabled | 269946 | 269978 | +32 | Full Treasury suite passes; final regression results recorded below |
| Combined generic collection dispatch | 269946 | 272682 | +2736 | Rejected: larger and Treasury runtime still fails |
| Preserve ternary branches while packing positive equalities | 269946 | 263443 | -6503 | Rejected: emulator UNKNOWN/application errors |
| Broader sharing with shorter string constants | 269946 | 256300 | -13646 | Rejected: Treasury runtime expression limit; also above 250000 |

The retained candidate source is 150197 bytes; its stripped emulator AST estimate is 269978 bytes. These are different measurements. Neither is a hosted executable-size certification. The retained candidate remains 19979 bytes above the largest integer strictly below 250000 and is not release-ready. No unchanged hosted failing candidate was rerun, certification gate bypassed, rules activated, merge or production deployment performed.

Retained-candidate validation: 953 unit tests passed; TypeScript and production build passed. Ten authenticated generated-rules suites passed: Welfare Level 12, Finance Level 4 account lifecycle/security, EOD settlement, automatic EOD posting, Treasury transfers, Cash Outflows, Management Cash settlement, receivables settlement, Level 11 payroll and POS Spark atomic checkout/corrections. These local results are not remote CI or hosted certification results.

Remote recovery validation: commit `acdfb4c` passes the previously failing Treasury transfer step and Cash Outflows. POS Spark corrections, unit tests, typecheck and build pass, but its later tooling installation fails with npm E404 for `rollup-4.69.3.tgz`: the root `npm install --package-lock=false` re-resolves application dependencies after the successful locked install. The POS workflow now installs its pinned Firebase CLI in an isolated runner directory and uses that CLI from PATH. The rules-test SDK stays at the version already installed by `npm ci`; checks and assertions are unchanged. This workflow-only follow-up does not change generated rules or their measured size. Remote verification of the follow-up remains required.
