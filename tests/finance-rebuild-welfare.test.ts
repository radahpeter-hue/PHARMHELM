import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { hasAnyRole } from '../src/utils/roles';
import {canAccessWelfareFunding} from '../src/domain/finance/welfareOperatorAccess';

const source = fs.readFileSync('src/pages/Welfare.tsx', 'utf8');
const policy = source.match(/const isAdmin = hasAnyRole\(profile, (\[[^\]]+\])\)/);
assert.ok(policy);
const adminRoles = JSON.parse(policy[1].replaceAll("'", '"')) as string[];

test('ordinary employee portal roles do not expose Welfare Admin', () => {
  for (const role of ['cashier', 'pharmacist', 'dispenser', 'cleaner', 'trainee', 'Branch Manager']) {
    assert.equal(hasAnyRole({ role }, adminRoles), false, role);
  }
  assert.match(source, /\{isAdmin && \(/);
});

test('legacy portal admin roles keep CSR, while funding has a separate Welfare Management route', () => {
  for (const role of ['owner', 'CEO', 'HR Head', 'HR Manager', 'HR Support Personnel', 'admin']) {
    assert.equal(hasAnyRole({ role }, adminRoles), true, role);
  }
  assert.equal(hasAnyRole({ role: 'pharmacist', secondaryRoles: ['HR Head'] }, adminRoles), true);
  assert.doesNotMatch(source, /onClick=\{\(\) => setActiveTab\('admin_welfare'\)\}/);
  assert.match(source, /setActiveTab\('admin_csr'\)/);
  const app = fs.readFileSync('src/App.tsx', 'utf8');
  const sidebar = fs.readFileSync('src/components/Sidebar.tsx', 'utf8');
  assert.match(app, /app\/welfare-management/);
  assert.match(sidebar, /label: 'Welfare Management'/);
  assert.equal(canAccessWelfareFunding({role:'HR Head'},()=>false),true);
  for(const role of ['Cashier','Dispenser','Pharmacist','Branch Manager','QA Head','Marketing Head','IT Head'])
   assert.equal(canAccessWelfareFunding({role},()=>false),false,role);
});
