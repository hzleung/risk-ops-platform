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
import { authInterceptor, errorInterceptor } from '@risk-ops/core';
import { appRoutes } from './app.routes';

// remote 独立运行时自己的 providers；被 host 加载时用的是 host 的
// injector（auth/config/store 都是 host 的实例），这份配置只在
// 单独启动 4201 开发时生效。/api 走 proxy.conf.json 转发到 3333。
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor, errorInterceptor]),
    ),
  ],
};
