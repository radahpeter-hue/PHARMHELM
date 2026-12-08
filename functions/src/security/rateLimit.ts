import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

/** Read within the protected transaction; call stageRateLimit after every business read. */
export async function readRateLimit(tx: Transaction, db: Firestore, uid: string, operation: string, max: number) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !/^[a-z]{1,32}$/.test(operation) || !Number.isSafeInteger(max) || max < 1) {
    throw new HttpsError('invalid-argument', 'Invalid rate policy');
  }
  const window = Math.floor(Date.now() / 60000);
  const ref = db.collection('backend_rate_limits').doc(`${uid}_${operation}_${window}`);
  const prior = await tx.get(ref);
  const count = prior.exists ? prior.get('count') : 0;
  if (!Number.isSafeInteger(count) || count >= max) throw new HttpsError('resource-exhausted', 'Too many requests');
  return { ref, count, window };
}

export function stageRateLimit(tx: Transaction, entry: Awaited<ReturnType<typeof readRateLimit>>) {
  tx.set(entry.ref, { count: entry.count + 1, window: entry.window });
}
