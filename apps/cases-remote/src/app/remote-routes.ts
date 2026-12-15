import { Routes } from '@angular/router';
import { permissionGuard } from '@risk-ops/core';

// cases 域的路由表，由 remote 通过 federation 暴露给 host：
// host 的 'cases' 路径 loadChildren 到这里，子路径保持不变
// （'' 列表、'new' 新建、':id' 详情），URL 和拆分前完全一致。
// 顺序注意：'new' 必须在 ':id' 前面，否则 new 会被当成 id。
export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('@risk-ops/features-cases').then((m) => m.CaseListComponent),
  },
  {
    path: 'new',
    canActivate: [permissionGuard],
    data: { permission: 'cases.create' },
    loadComponent: () =>
      import('@risk-ops/features-cases').then((m) => m.CaseFormComponent),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('@risk-ops/features-cases').then((m) => m.CaseDetailComponent),
  },
];
