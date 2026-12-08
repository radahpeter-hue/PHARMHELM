# Mandatory hosted deployment and production cutover prerequisites

The local Level 2 foundation certificate grants no deployment, billing, merge, rules-change or production-write authority. `.github/workflows/firebase-deploy.yml` runs on pushes to `main`; a merge can trigger a production Firestore rules, index, Storage rules and live Hosting pipeline even when the PR changes no rules source. Do not merge under the current no-deployment instruction. A later merge needs explicit authorization for this consequence or an approved, verified deployment-free path. Every item below is unresolved until evidence is attached to a later deployment decision.

| Gate | Exact evidence or owner action |
| --- | --- |
| Hosting SHA discrepancy (`f40f3a3` vs `754284e`) | Grant read-only Hosting site/target, release history and deployed artifact access for project `gen-lang-client-0911422817`; compare workflow build SHA, Hosting target and served asset/cache/service worker. No diagnostic deployment. |
| Active Firestore rules HTTP 403 and rule release | Grant read-only access to deployed rules release for named database `ai-studio-f7d8654b-e089-425a-a506-38159afe1e75` and show matching release ID/time; locally measured candidate is not hosted certification. |
| Database region and runtime region | Grant read-only named database metadata access; owner approves Functions region after inspecting residency and latency. Local `us-central1` is a placeholder. |
| Backup and restore | Provide current backup schedule, retention and demonstrated recovery evidence or authorize an operator to perform a safe restore exercise outside production. |
| Financial and inventory reconciliation | Provide authorized read-only account, ledger, stock and movement snapshots or authorize a trusted operator to run reconciliation; resolve any variances before switching writers. Do not edit Martin Pharma records for this evidence. |
| Production writer/IAM inventory | Inspect actual service identities, scheduled jobs, admin scripts and legacy clients for each affected collection; confirm overlapping rules and direct-write negative tests before operation-specific cutover. |
| Hosted rules capacity | On an owner-approved candidate, use the hosted Firebase certification path and record the active rules release; no claim of recovered capacity from Level 2. |
| Billing and paid services | Owner explicitly approves Blaze, eligible payment method and staging/production project choice before Gen 2 hosted build/deploy. No paid infrastructure was activated at Level 2. |
| IAM and secrets | Owner approves least-privilege separate keyless CI/deployment and runtime service identities, required Firestore/App Check/secret permissions and environment isolation; test hosted IAM, which cannot be verified in emulators. |
| Abuse and cost controls | Configure App Check provider/enforcement, per-operation rate limits, min/max instances, concurrency, timeout/memory, billing budgets and alerts, available service caps, artifact cleanup, log retention, monitoring and emergency stop owner. Alerts are not a universal hard spending cap. |
| Cutover approval | Require successful Level 3 operation-specific parity, bypass and accounting tests, hosted infrastructure checks, reconciliation and explicit owner authorization for every deployment and rule change. |

No production data was modified, no hosted Functions deployed and no production Firestore rules changed in Level 2. The detailed safeguards and dependency map remain in `READINESS.md`, `FINANCIAL-WRITER-INVENTORY.md` and `LEVEL3-ACCEPTANCE.md`.
