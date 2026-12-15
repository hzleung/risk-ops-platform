import { Route } from '@angular/router';
import { permissionGuard } from '@risk-ops/core';
import { routes as caseRoutes } from './remote-routes';

// remote 独立运行时（4201）的路由：和 host 里挂载的形态保持一致，
// 这样单独开发 cases 域时看到的页面和集成后一样。
export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'cases' },
  { path: 'cases', children: caseRoutes },
  {
    path: 'audit',
    canActivate: [permissionGuard],
    data: { permission: 'audit.view' },
    loadComponent: () =>
      import('@risk-ops/features-cases').then((m) => m.AuditLogComponent),
  },
  { path: '**', redirectTo: 'cases' },
];
