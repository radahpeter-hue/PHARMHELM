import { HttpsError } from 'firebase-functions/v2/https';

export function exactObject(input: unknown, keys: readonly string[], maxBytes = 2048): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) throw new HttpsError('invalid-argument', 'Invalid request');
  const data = input as Record<string, unknown>;
  if (Object.keys(data).some(key => !keys.includes(key)) || JSON.stringify(data).length > maxBytes) {
    throw new HttpsError('invalid-argument', 'Invalid request');
  }
  return data;
}

export function identifier(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) {
    throw new HttpsError('invalid-argument', 'Invalid identifier');
  }
  return value;
}
