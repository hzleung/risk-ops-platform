import { Route } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { permissionGuard } from '@risk-ops/core';
import { RemotePlaceholder } from './remote-placeholder';
import { RemoteUnavailable } from './remote-unavailable';

// remote 只在浏览器加载；服务端（构建期路由提取/SSR）返回占位，
// 否则 loadRemoteModule 在 Node 里找不到 remote 会直接报错。
const isBrowser = typeof document !== 'undefined';

// host 只保留 dashboard 和路由组装；cases 域已拆成 remote，
// 运行时按 federation.manifest.json 里的地址加载。
// URL 不变：/cases、/cases/new、/cases/:id、/audit 和拆分前一致。
// 回滚开关：把 cases/audit 两条路由换回本地懒加载
// import('@risk-ops/features-cases') 即可，业务 lib 一直都在。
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
    loadChildren: () =>
      isBrowser
        ? loadRemoteModule('cases', './routes').then((m) => m.routes).catch(() => [{ path: '**', component: RemoteUnavailable }])
        : Promise.resolve([{ path: '**', component: RemotePlaceholder }]),
  },
  {
    path: 'audit',
    canActivate: [permissionGuard],
    data: { permission: 'audit.view' },
    loadComponent: () =>
      isBrowser
        ? loadRemoteModule('cases', './audit').then(
          (m) => m.AuditLogComponent,
        ).catch(() => RemoteUnavailable)
        : Promise.resolve(RemotePlaceholder),
  },
  { path: '**', redirectTo: 'dashboard' },
];
