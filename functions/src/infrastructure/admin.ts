import { App, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';

/** Tests must use an isolated demo project and both emulators. Never permit a partial emulator setup. */
export function assertEnvironment(): void {
  const project = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || process.env.FIREBASE_CONFIG && JSON.parse(process.env.FIREBASE_CONFIG).projectId;
  const auth = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const firestore = process.env.FIRESTORE_EMULATOR_HOST;
  if (Boolean(auth) !== Boolean(firestore)) throw new Error('Both Firebase emulators are required together');
  if (auth || firestore) {
    if (!project?.startsWith('demo-')) throw new Error('Emulators require an isolated demo- project');
    if (!/^127\.0\.0\.1:|^localhost:/.test(auth!) || !/^127\.0\.0\.1:|^localhost:/.test(firestore!)) {
      throw new Error('Emulator hosts must be local');
    }
  } else if (!project || project.startsWith('demo-')) {
    throw new Error('Hosted backend requires a real project and separate environment configuration');
  }
  if (!process.env.FIRESTORE_DATABASE_ID && !auth) throw new Error('Named Firestore database must be configured for hosted backend');
}

export function adminApp(): App {
  assertEnvironment();
  return getApps().length ? getApp() : initializeApp();
}

export function adminDb(): Firestore {
  const app = adminApp();
  const databaseId = process.env.FIRESTORE_DATABASE_ID;
  return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
}
