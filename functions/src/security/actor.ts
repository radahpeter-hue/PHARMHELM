import type { Firestore, Transaction } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

export type Actor = Readonly<{
  uid: string;
  tenantId: string;
  role: string;
  secondaryRoles: string[];
  branchIds: string[];
  roleRealmId?: string;
}>;

const validId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const validRole = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9 _/-]{1,128}$/.test(value);

/** Must be invoked on the transaction used for a protected write. Never use client role claims. */
export async function resolveActor(tx: Transaction, db: Firestore, uid: string, tenantId: string): Promise<Actor> {
  if (!validId(uid)) throw new HttpsError('unauthenticated', 'Authentication required');
  if (!validId(tenantId)) throw new HttpsError('invalid-argument', 'Invalid tenant');
  const snapshot = await tx.get(db.collection('staff').doc(uid));
  const staff = snapshot.data();
  if (!staff || staff.tenantId !== tenantId || staff.is_duplicate || staff.active !== true || staff.status !== 'active') {
    throw new HttpsError('permission-denied', 'Access denied');
  }
  const branches = [staff.branch_id, staff.default_branch_id, ...(Array.isArray(staff.assigned_branches) ? staff.assigned_branches : [])];
  if (!validRole(staff.role) || branches.some(v => v != null && v !== '' && !validId(v))) {
    throw new HttpsError('permission-denied', 'Access denied');
  }
  return { uid, tenantId, role: staff.role,
    secondaryRoles: Array.isArray(staff.secondaryRoles) ? staff.secondaryRoles.filter(validRole) : [],
    branchIds: [...new Set(branches.filter(validId))],
    ...(validId(staff.roleRealmId) ? { roleRealmId: staff.roleRealmId } : {}) };
}

const management = new Set(['owner', 'ceo', 'ceo / md']);
export function authorizeBranch(actor: Actor, branchId: string): void {
  if (!validId(branchId)) throw new HttpsError('invalid-argument', 'Invalid branch');
  if (!actor.branchIds.includes(branchId) && ![actor.role, ...actor.secondaryRoles].some(role => management.has(role.toLowerCase()))) {
    throw new HttpsError('permission-denied', 'Access denied');
  }
}

export function authorizeRole(actor: Actor, permittedRoles: readonly string[]): void {
  if (![actor.role, ...actor.secondaryRoles].some(role => permittedRoles.includes(role))) {
    throw new HttpsError('permission-denied', 'Access denied');
  }
}

/** Match the existing role realm access fields, evaluated in the business transaction. */
export async function authorizeOperation(tx: Transaction, db: Firestore, actor: Actor, moduleKey: string, permittedRoles: readonly string[]): Promise<void> {
  if ([actor.role, ...actor.secondaryRoles].some(role => permittedRoles.includes(role))) return;
  const realmId = actor.roleRealmId || `${actor.tenantId}_${actor.role.replace(/\s+/g, '_').toLowerCase()}`;
  if (!validId(realmId)) throw new HttpsError('permission-denied', 'Access denied');
  const realm = (await tx.get(db.collection('role_realms_of_operation').doc(realmId))).data();
  if (realm?.tenantId !== actor.tenantId || realm.roleType !== 'custom' || realm.roleName !== actor.role ||
    !['view_functional', 'all'].includes(realm.permissions?.[moduleKey]?.accessLevel)) {
    throw new HttpsError('permission-denied', 'Access denied');
  }
}

export function requireChecker(makerUid: string, checker: Actor, state: string, expectedState: string): void {
  if (checker.uid === makerUid || state !== expectedState) throw new HttpsError('failed-precondition', 'Approval state invalid');
}
