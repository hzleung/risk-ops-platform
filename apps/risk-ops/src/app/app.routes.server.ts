import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // 数据页服务端渲染：每次请求现取 API 数据直出 HTML，
  // 浏览器水合时用 TransferState 复用，不重复请求。
  // 顺序注意：cases/new 必须在 cases/:id 前面，
  // 否则 new 会被当成 id 匹配进详情页（和 app.routes.ts 同一个坑）
  { path: 'dashboard', renderMode: RenderMode.Server },
  { path: 'cases', renderMode: RenderMode.Server },
  { path: 'cases/new', renderMode: RenderMode.Prerender },
  { path: 'cases/:id', renderMode: RenderMode.Server },
  // 其余（审计、根重定向）不依赖服务端数据，预渲染静态壳
  { path: '**', renderMode: RenderMode.Prerender },
];