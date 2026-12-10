import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from '../infrastructure/admin';

/** Host deployments require App Check; emulator-only probes use a separate entry point. */
export const hostedCallableOptions = { region: 'us-central1', enforceAppCheck: true,
  consumeAppCheckToken: true, maxInstances: 2, minInstances: 0, concurrency: 10, timeoutSeconds: 30, memory: '256MiB' as const };

export async function verifiedUid(request: CallableRequest): Promise<string> {
  if (!request.auth?.uid) throw new HttpsError('unauthenticated', 'Authentication required');
  // Check disabled users and revocation on every sensitive call. Staff permissions are read again inside its transaction.
  try {
    const header = request.rawRequest.headers.authorization;
    const token = /^Bearer (.+)$/i.exec(typeof header === 'string' ? header : '')?.[1];
    if (!token) throw new Error('Missing token');
    const verified = await getAuth(adminApp()).verifyIdToken(token, true);
    if (verified.uid !== request.auth.uid) throw new Error('UID mismatch');
    return verified.uid;
  } catch {
    throw new HttpsError('unauthenticated', 'Authentication required');
  }
}

export function hostedOperation<Request, Response>(handler: (request: CallableRequest<Request>) => Promise<Response>) {
  return onCall<Request>(process.env.FUNCTIONS_EMULATOR === 'true' ? { ...hostedCallableOptions, enforceAppCheck: false, consumeAppCheckToken: false } : hostedCallableOptions, handler);
}
