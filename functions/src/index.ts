import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { adminDb } from './infrastructure/admin';

/** Probe only. No business writes or tenant data are exposed by this endpoint. */
export const backendProbe = process.env.FUNCTIONS_EMULATOR === 'true' ? onCall({ region: 'us-central1', enforceAppCheck: false }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Authentication required');
  if (request.data == null || typeof request.data !== 'object' || Array.isArray(request.data) || Object.keys(request.data).length !== 0) {
    throw new HttpsError('invalid-argument', 'Probe takes no parameters');
  }
  try {
    // A fixed, absent document proves that Admin SDK is connected without reading user data.
    await adminDb().doc('backend_probe_connectivity/probe').get();
    return { ok: true, version: 1 };
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    if (process.env.FUNCTIONS_EMULATOR === 'true') console.error('Probe emulator failure', error);
    throw new HttpsError('unavailable', 'Backend connectivity unavailable');
  }
}) : undefined;
