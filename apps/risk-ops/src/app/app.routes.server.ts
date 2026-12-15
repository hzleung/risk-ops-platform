import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // dashboard 留在 host，继续服务端渲染直出真数据。
  { path: 'dashboard', renderMode: RenderMode.Server },
  // cases/audit 已拆到 remote，试点第一步走客户端渲染：
  // remote 代码运行时从 manifest 地址加载，服务端不参与。
  // SSR 补齐是 Batch D 的事。
  { path: 'cases', renderMode: RenderMode.Client },
  { path: 'cases/**', renderMode: RenderMode.Client },
  { path: 'audit', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Prerender },
];
