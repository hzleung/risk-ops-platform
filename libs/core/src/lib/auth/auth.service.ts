import { Injectable, signal } from "@angular/core";
import { DEFAULT_ROLE, hasPermission, Permission, Role, ROLES } from "./roles";

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly roleState = signal<Role>(DEFAULT_ROLE);

  readonly currentRole = this.roleState.asReadonly();
  readonly roles: readonly Role[] = ROLES;

  can(permission: Permission): boolean {
    return hasPermission(this.roleState(), permission)
  }

  setRole(role: Role): void {
    this.roleState.set(role);
  }
}