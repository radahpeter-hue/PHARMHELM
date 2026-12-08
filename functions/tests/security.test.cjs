const { test } = require('node:test');
const assert = require('node:assert/strict');
const { authorizeBranch, authorizeRole, requireChecker } = require('../lib/security/actor');
const { exactObject, identifier } = require('../lib/security/validation');

const actor = { uid: 'maker', tenantId: 't1', role: 'Dispenser', secondaryRoles: ['Finance Officer'], branchIds: ['Masaka'] };
test('secondary role and assigned branch work, forged branch and role do not', () => {
  assert.doesNotThrow(() => authorizeBranch(actor, 'Masaka'));
  assert.doesNotThrow(() => authorizeRole(actor, ['Finance Officer']));
  assert.throws(() => authorizeBranch(actor, 'Other'));
  assert.throws(() => authorizeRole(actor, ['HR Head']));
});
test('maker-checker rejects self approval and stale state', () => {
  assert.throws(() => requireChecker('maker', actor, 'pending', 'pending'));
  assert.throws(() => requireChecker('someone-else', actor, 'approved', 'pending'));
  assert.doesNotThrow(() => requireChecker('someone-else', actor, 'pending', 'pending'));
});
test('request validator rejects unexpected fields and path segments', () => {
  assert.deepEqual(exactObject({ tenantId: 't1' }, ['tenantId']), { tenantId: 't1' });
  assert.throws(() => exactObject({ tenantId: 't1', role: 'CEO' }, ['tenantId']));
  assert.throws(() => identifier('../staff/other'));
});
