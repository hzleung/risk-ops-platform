export type Role = 'analyst' | 'reviewer' | 'admin';

export type Permission =
  | 'cases.view'
  | 'cases.create'
  | 'cases.transition'
  | 'audit.view'

export const ROLES: readonly Role[] = ['analyst', 'reviewer', 'admin'];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  analyst: ['cases.view'],
  reviewer: ['cases.view', 'cases.create', 'cases.transition'],
  admin: ['cases.view', 'cases.create', 'cases.transition', 'audit.view'],
};

export const DEFAULT_ROLE: Role = 'reviewer';
export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}