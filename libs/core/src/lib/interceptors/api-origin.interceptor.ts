import {
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID, REQUEST } from '@angular/core';

// 服务端渲染时 HttpClient 没有“当前页面”概念，相对路径 /api
// 发不出去，必须补成绝对地址。地址从这次 SSR 请求本身取
// （REQUEST 令牌）：用户用什么域名/端口访问，API 就请求同源
// 的 /api——Docker 里是同容器挂载的 API，开发时是 dev server
// 转发到独立 API。浏览器端不做任何事，相对路径本来就同源。
export const apiOriginInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
) => {
  const platformId = inject(PLATFORM_ID);
  if (!isPlatformServer(platformId) || !req.url.startsWith('/')) {
    return next(req);
  }
  const request = inject(REQUEST);
  if (!request) {
    // 预渲染时没有真实请求（REQUEST 为 null），
    // 数据页走 Server 渲染模式不会走到这里；
    // 真走到就让请求按原样发出，错误由调用方处理
    return next(req);
  }
  const origin = new URL(request.url).origin;
  return next(req.clone({ url: `${origin}${req.url}` }));
};