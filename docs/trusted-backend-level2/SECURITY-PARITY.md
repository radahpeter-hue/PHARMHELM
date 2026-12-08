# Security parity register (Level 2.2)

These are reusable backend boundaries for future operation-specific services. A passing probe does not prove every legacy operation has equivalent permission behavior. Client rule predicates remain intact.

| Existing rule / source | Invariant | Backend service | Test evidence | Remaining migration requirement |
| --- | --- | --- | --- | --- |
| `getUserData`, `staff/{uid}` | Current staff document determines identity, role, tenant and status | `resolveActor` reads staff in business transaction; disabled, duplicate or missing staff denied | Synthetic callable test in [CI run 48025487493](https://github.com/radahpeter-hue/PHARMHELM/actions/runs/48025487493), including disabled and changed staff | Legacy token fallback and owner-email exceptions require explicit owner approval before operation parity/cutover |
| `isTenantMember` | Prevent cross-tenant access | `resolveActor` compares canonical staff tenant with requested tenant | Cross-tenant callable denial | Verify all indirect document paths per operation |
| `isAssignedToBranch` | Branch assignment or owner/CEO scope | `authorizeBranch` uses canonical branch list and owner/CEO scope | Assigned and other-branch callable tests | Cross-branch transaction checks both endpoints; per-operation scope review |
| `hasAnyRole` | Primary and secondary roles | `authorizeOperation` checks both | Forged role rejection and secondary role grant/revocation callable cases | Every operation must supply its own permitted roles |
| `hasCustomModuleFunctional` | Custom realm matches tenant and staff role and permission access level | `authorizeOperation` transactionally loads role realm | Unit negative coverage; integration coverage pending | Confirm functional versus view permission on each migrated operation |
| Operation-specific maker-checker rules | No self approval; required state transition | `requireChecker` | Unit self/state denial | Apply only to approved operations with transactionally loaded maker/state |
| Callable Auth / revoked tokens | Caller proves Firebase identity | `verifiedUid` verifies bearer token with revocation check; `resolveActor` rechecks current staff | Authenticated/unauthenticated callable; revoked-token integration pending | Design Firebase Auth disable/revoke operational recovery |
| No client authority over fields | Reject arbitrary path and role arguments | `exactObject`, `identifier` | Forged role and malformed callable denial | Introduce operation schemas for monetary/date/policy fields |
| Abuse and App Check | Bound automated misuse | `readRateLimit` and `stageRateLimit`; hosted options require App Check | Rate cap callable test pending | App Check provider registration, consume-token IAM and per-operation limits before hosted launch |

**Exception decision:** Existing Firestore rules permit three specific owner emails and token-based initial linking when staff is absent. The backend currently denies those cases. No existing production path uses this backend. Do not cut over operations until the exception is migrated safely or explicitly retired by owner decision, with tests. The generic synthetic probe is exported only when `FUNCTIONS_EMULATOR=true`; no arbitrary financial endpoint exists.
