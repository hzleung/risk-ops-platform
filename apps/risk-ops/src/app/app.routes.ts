import { Route } from '@angular/router';
import { permissionGuard } from '@risk-ops/core';

// 这一批先用 app 内的占位组件跑通懒加载，
// 下一批再把 dashboard / cases 搬进 libs/features/*，路由改成 @risk-ops/*
// 顺序注意：'cases/new' 这类具体路由以后必须放在 'cases/:id' 前面
// 导出名沿用脚手架的 appRoutes（原 Batch 1 写的是 routes），
// app.config.ts / app.config.server.ts 都是按这个名字引的
export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('@risk-ops/features-dashboard').then(
        (m) => m.DashboardComponent,
      ),
  },
  {
    path: 'cases',
    loadComponent: () =>
      import('@risk-ops/features-cases').then(
        (m) => m.CaseListComponent,
      ),
  },
  {
    path: 'cases/new',
    canActivate: [permissionGuard],
    data: { permisson: 'cases.create' },
    loadComponent: () =>
      import('@risk-ops/features-cases').then(
        (m) => m.CaseFormComponent,
      ),
  },
  {
    path: 'cases/:id',
    loadComponent: () =>
      import('@risk-ops/features-cases').then(
        (m) => m.CaseDetailComponent,
      ),
  },
  {
    path: 'audit',
    canActivate: [permissionGuard],
    data: { permission: 'audit.view' },
    loadComponent: () =>
      import('@risk-ops/features-cases').then((m) => m.AuditLogComponent)
  },
  { path: '**', redirectTo: 'dashboard' },
];
