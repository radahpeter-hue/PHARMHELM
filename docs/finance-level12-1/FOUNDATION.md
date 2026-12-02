# Sublevel 12.1: read-only Welfare foundation

## Baseline and boundary

- Branch base: `f40f3a373bbe9f921c3ad223d6aefe7b5ac4b413` on `main`. The fresh clone had no local changes. PR #130 was already closed, unmerged, with its branch retained. No code, rules, tests, or generator changes were copied from it.
- [Production deployment run 46838503377](https://github.com/radahpeter-hue/PHARMHELM/actions/runs/46838503377) succeeded at this SHA. Its active named-database rules fingerprint step and exact post-check passed; the rules deployment step was skipped because the source already matched. Live Hosting served bundle `index-CVpX_hGw.js` containing `f40f3a3`. The deployment workflow built and published that SHA. This establishes application/rules source alignment at the run; it does not expose a numeric compiled executable size.
- Baseline authored rules: 284,971 bytes. Exact generated release source: 140,405 bytes, SHA-256 `ca4cc2f01419d590826396873c233bca22145e7a57e2b5d732e7636161b4c7b1`. The same generated fingerprint is recorded by the earlier [hosted acceptance](https://github.com/radahpeter-hue/PHARMHELM/actions/runs/45631741205), which verified that source against the Firebase activation bound under 256,000 bytes. The host did not report an exact byte count.

## Implemented

- Cash & Banking retains the Welfare historical ledger, filters, exports, and reconciliation notice. Its portfolio card no longer presents a derived historical estimate as available balance. The generic transfer button is absent.
- Finance Management has one read-only Welfare Management entry point. It uses the same history and reconciliation view as Cash & Banking. No new account, opening balance, posting engine, or employee allocation contract was introduced.
- The employee portal retains its own records, payslips, salary advances, and CSR. The legacy administrative limit adjustment and Welfare entry editor have been removed from that portal. The self-service limit is labelled as a benefit limit, not funded cash. Existing POS Staff Welfare posting is unchanged and remains legacy, non-cash accounting; it has **not** been integrated with a funded reserve.
- Authored rules deny fallback writes to `welfare` and `welfareAllocations`, generic `cashTransfers` involving Welfare, Welfare-category Management and Branch expenses and ledger movements. The existing canonical POS and atomic revision permissions remain separate. No client-origin marker is trusted. The manual Branch expense category selector also refuses Staff Welfare.

## Rules capacity and checks

| Candidate | Authored source | Generated source | Generated SHA-256 | Local stripped coverage tree |
| --- | ---: | ---: | --- | ---: |
| Verified main base | 284,971 | 140,405 | `ca4cc2f01419d590826396873c233bca22145e7a57e2b5d732e7636161b4c7b1` | 187,996 |
| Initial 12.1 guard layout, rejected for more size | 285,414 | 140,689 | `c8a4795215321d84d4c0cbb7a62dc469ee0eba89bd0b0c7b1c78ec70b944a61d` | 188,332 (+336) |
| Intermediate 12.1 guard layout, superseded | 285,366 | 140,668 | `541cb424ae3046b4ff21ec1363f02a2d6ef5f832a846f255f895cfeee982b353` | 188,269 (+273) |
| Branch expense guards without shared predicate, rejected for size | 285,563 | 140,770 | `49badfb1e4c70906dd58447d2b145456ca85508b09db57ba0a1fcd18263c1e79` | 188,422 (+426) |
| Final 12.1 guard layout | 285,458 | 140,647 | `09d8b4972a89655634256a4c1196fcd69c82cd5d52c76ce6d518ba96ebae64d2` | 188,299 (+303) |

The coverage tree is obtained from the emulator `:ruleCoverage` report after removing source positions and counters, then serializing compact JSON. It is a **reproducible relative compiler proxy, not the stripped executable AST or Firebase's compiled executable byte count**. The previously recorded 249,605-byte local AST estimate belonged to the byte-identical generated baseline, but its measuring procedure is not stored in this repository. Adding the proxy delta gives an indicative 249,908 bytes, with a nominal 92-byte margin to 250,000; this is an inference across two different metrics, **not a verified below-250,000 executable estimate**. A direct reproducible AST estimate remains an acceptance blocker if the required threshold cannot be independently measured. Hosted validation of the exact final generated SHA is also mandatory.

The rules optimizations replaced two repeated fallback comparisons with the existing exact `dedicatedWriteCollection` collection set, shared an identical Welfare-category predicate for Management and Branch expenses, and combined the two existing receivables exclusions with the new Welfare route exclusions. They do not change unrelated routes or the release generator. The larger candidate was discarded before push. Authored and generated candidate decisions were checked in the authenticated Welfare test; the baseline control demonstrated that a legacy unbacked `cashTransfers` Welfare transfer had been allowed.

Local verification: 956 unit tests, TypeScript, production build, authenticated Welfare tests against authored and generated candidate, Finance Level 4, Level 5 transfers and charges, EOD settlement and automatic posting, cash outflows, Management Cash, receivables, payroll, and POS Spark checkout. Browser checks cover Welfare and Finance navigation at 360, 390, 768, 1280, and 1440 pixels plus Treasury at 1024 and 1440 pixels. CI and exact hosted candidate results must be recorded on the pull request before release acceptance.

Historical allocations, legacy Petty Cash withdrawals, and approved benefits are evidence for reconciliation, not funded cash. No live records are rewritten. Funding, employee allocation/recall, utilization and transfers remain outside 12.1.
