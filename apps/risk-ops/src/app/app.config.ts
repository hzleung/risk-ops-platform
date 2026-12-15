import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  provideHttpClient,
  withFetch,
  withInterceptors,
} from '@angular/common/http';
import {
  apiOriginInterceptor,
  authInterceptor,
  errorInterceptor,
} from '@risk-ops/core';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    // 试点期先关 hydration：federation dev 下水合报错会打断顶栏交互，
    // SSR 直出和 TransferState 不受影响，Batch D 再评估恢复。
    provideRouter(appRoutes),
    provideHttpClient(
      withFetch(),
      // 顺序：先补服务端绝对地址，再带身份头，最后统一记错误日志
      withInterceptors([
        apiOriginInterceptor,
        authInterceptor,
        errorInterceptor,
      ]),
    ),
  ],
};
