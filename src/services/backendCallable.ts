import { getFunctions, connectFunctionsEmulator, httpsCallable, type HttpsCallableResult, type Functions } from 'firebase/functions';
import { auth } from '../firebase';

let functions: Functions | undefined;
function backendFunctions(): Functions {
  if (!functions) {
    functions = getFunctions(auth.app, 'us-central1');
    if (import.meta.env?.DEV && import.meta.env?.VITE_USE_BACKEND_EMULATOR === 'true') {
      connectFunctionsEmulator(functions, '127.0.0.1', 5001);
    }
  }
  return functions;
}

/** Authenticated transport for operation-specific trusted backend callables. */
export async function callBackend<Request, Response>(name: string, input: Request): Promise<Response> {
  if (!auth.currentUser) throw new Error('Authentication required');
  try {
    const result: HttpsCallableResult<Response> = await httpsCallable<Request, Response>(backendFunctions(), name)(input);
    return result.data;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) throw error;
    throw new Error('Backend network request failed', { cause: error });
  }
}
