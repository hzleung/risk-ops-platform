import { HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { AuthService } from '../auth/auth.service';

export const AUTH_TOKEN_KEY = 'risk-ops-token';

// 每个请求自动带上身份：
// - x-user-role：当前角色，API 服务端靠它做写权限校验（403）。
//   真实系统里角色从登录态/JWT 里来，原理一样：服务端说了算，
//   前端藏按钮只是体验，拦不住手动发请求的人。
// - Authorization：本地存了 token 才带（演示版没人写它，
//   留着是给以后接真登录预留的入口）。
export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
) => {
  const platformId = inject(PLATFORM_ID);
  const auth = inject(AuthService);
  if (!isPlatformBrowser(platformId)) {
    return next(req);
  }
  const headers: Record<string, string> = {
    'x-user-role': auth.currentRole(),
  };
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return next(req.clone({ setHeaders: headers }));
};
