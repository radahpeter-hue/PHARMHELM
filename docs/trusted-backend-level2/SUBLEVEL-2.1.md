# Level 2.1: emulator foundation checkpoint

Starting baseline: `main` at `754284e39934832edcd6cf9c86181b2c29937fa2`; Level 1 design is draft PR #137 and is not merged. Engineering branch: `feature/trusted-backend-level2`.

Added a Node 22 Functions Gen 2 project with an isolated `demo-pharmhelm-backend` emulator project, Admin SDK initialization guard, test-only authenticated probe, and unused frontend callable transport. The production deploy workflow remains restricted to `main` and has no Functions deploy step. The probe is exported only while `FUNCTIONS_EMULATOR=true` and must not be deployed to a hosted project. The existing Firestore rules file is unchanged.

To reproduce from repository root:

```bash
npm ci
npm ci --prefix functions
npm run typecheck
npm run build
npm test
npm test --prefix functions
npm run test:emulator --prefix functions
```

The last command uses the Auth, Firestore and Functions emulators with synthetic Auth users and a fixed missing Firestore document. No credentials or live records are required. The frontend service is opt-in with `VITE_USE_BACKEND_EMULATOR=true` in development; production operations have no calls to it. For a future hosted operation, configure `FIRESTORE_DATABASE_ID` explicitly and independently certify region, App Check and permissions.

On this execution host, backend TypeScript compilation and one environment unit test passed, frontend typecheck and build passed; 956 existing application unit tests passed. The Functions emulator discovered `backendProbe` but its worker failed with `listen EPERM` on `/tmp/fire_emu_*.sock` because Unix domain sockets are disallowed in this host. The first CI run found an invalid reserved collection ID in the probe, which was corrected and re-run. [CI run 48023912297](https://github.com/radahpeter-hue/PHARMHELM/actions/runs/48023912297) passed the build, 956 existing tests, backend unit test, and authenticated/unauthenticated/malformed callable tests on a GitHub runner. **Sublevel 2.1 is locally emulated and certified by CI** at remote commit `245950a1226bb2c56e5178e821b594278dd6387c`; local workspace emulator remains blocked by Unix socket policy.

Do not proceed to production cutover, deployment, rules retirement or Blaze activation. Outstanding Level 1 production gates remain: Hosting SHA discrepancy, production rules HTTP 403, active rules, Firestore region, backups, financial and inventory reconciliation, complete writer paths and hosted capacity certification.
