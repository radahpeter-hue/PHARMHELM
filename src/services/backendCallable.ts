import { getFunctions, connectFunctionsEmulator, httpsCallable, type HttpsCallableResult } from 'firebase/functions';
import { auth } from '../firebase';

const functions = getFunctions(auth.app, 'us-central1');
if (import.meta.env.DEV && import.meta.env.VITE_USE_BACKEND_EMULATOR === 'true') {
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}

/** Reserved for operation-specific backends; no production operations use this transport yet. */
export async function callBackend<Request, Response>(name: string, input: Request): Promise<Response> {
  if (!auth.currentUser) throw new Error('Authentication required');
  try {
    const result: HttpsCallableResult<Response> = await httpsCallable<Request, Response>(functions, name)(input);
    return result.data;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) throw error;
    throw new Error('Backend network request failed', { cause: error });
  }
}
