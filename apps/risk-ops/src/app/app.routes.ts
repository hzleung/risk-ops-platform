import { Route } from '@angular/router';
import { permissionGuard } from '@risk-ops/core';

// dashboard / cases 已搬进 libs/features/*，路由从 @risk-ops/* 懒加载，
// app 里不再放业务组件，只做组装
// 顺序是重点：'cases/new' 必须放在 'cases/:id' 前面，
// 否则 new 会被当成 id='new' 匹配进详情页
// 导出名沿用脚手架的 appRoutes，app.config.ts / app.config.server.ts
// 都是按这个名字引的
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
      import('@risk-ops/features-cases').then((m) => m.CaseListComponent),
  },
  {
    path: 'cases/new',
    // 守卫 + data.permission：analyst 直接输 URL 也进不来，会被跳回 /dashboard；
    // 列表页的“+ 新建案件”链接同时用指令藏起来，两道防线
    canActivate: [permissionGuard],
    data: { permission: 'cases.create' },
    loadComponent: () =>
      import('@risk-ops/features-cases').then((m) => m.CaseFormComponent),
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
      import('@risk-ops/features-cases').then((m) => m.AuditLogComponent),
  },
  { path: '**', redirectTo: 'dashboard' },
];