import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { appRoutes } from './app.routes';
import { authInterceptor, errorInterceptor } from '@risk-ops/core';

// zoneless：Angular 21 新应用默认就是 zoneless，这里显式写出来，
// 以后看代码一眼就知道没有 zone.js
// 注意：脚手架自带 SSR，provideClientHydration /
// provideBrowserGlobalErrorListeners 是脚手架原有的，保留不删；
// 路由导出名沿用脚手架的 appRoutes（原 Batch 1 写的是 routes，
// 改名会断 app.config.server.ts 的合并逻辑，所以这里不改名）
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(withEventReplay()),
    provideRouter(appRoutes),
    // withFetch：Angular 21 推荐，22 会变默认，先用上
    provideHttpClient(withFetch(),
      withInterceptors([authInterceptor, errorInterceptor])),
  ],
};
