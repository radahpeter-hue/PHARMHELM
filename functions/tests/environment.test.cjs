const { test } = require('node:test');
const assert = require('node:assert/strict');
const { assertEnvironment } = require('../lib/infrastructure/admin');

test('isolated demo project accepts both local emulators', () => {
  const before = { ...process.env };
  try {
    process.env.GCLOUD_PROJECT = 'demo-pharmhelm-backend';
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    assert.doesNotThrow(assertEnvironment);
    delete process.env.FIRESTORE_EMULATOR_HOST;
    assert.throws(assertEnvironment);
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    process.env.GCLOUD_PROJECT = 'gen-lang-client-0911422817';
    assert.throws(assertEnvironment);
  } finally {
    for (const key of ['GCLOUD_PROJECT', 'FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST']) {
      if (before[key] === undefined) delete process.env[key]; else process.env[key] = before[key];
    }
  }
});
