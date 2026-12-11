import { inject } from '@angular/core'
import { CanActivateFn, Router } from '@angular/router'
import { AuthService } from './auth.service'
import { LoggerService } from '../logger/logger.service';
import { Permission } from './roles';

export const permissionGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const logger = inject(LoggerService);
  const permission = route.data?.['permission'] as Permission | undefined;
  if (!permission || auth.can(permission)) {
    return true;
  }
  logger.warn(
    `权限不足: 角色 ${auth.currentRole()} 缺少 ${permission}, 拒绝进入 ${route.routeConfig?.path ?? ''}`
  );
  return router.createUrlTree(['/dashboard']);
}