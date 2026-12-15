import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { request as httpRequest } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCasesApiRouter } from '@risk-ops/cases-api';

const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

const app = express();
// trustProxyHeaders：部署在 Render 这类反向代理后面时，
// 真实域名/协议在 X-Forwarded-* 头里；不信任的话 SSR 拿到的
// 请求 URL 是内网地址，Host 白名单校验和同源 API 地址都会错位。
// 只列用到的三个头，不无条件全信任。
const angularApp = new AngularNodeAppEngine({
  trustProxyHeaders: ['x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto'],
});

/**
 * Cases API（真实 HTTP 后端）只在 SERVE_API=true 时挂载。
 *
 * 为什么加这个开关：这份 server.ts 在两个地方跑——
 * 开发时 Angular dev server 用它做 SSR，Docker 里它就是生产服务器。
 * 如果无条件挂载，开发时 /api 请求一旦落到这里，
 * dev server 里就多出一个影子后端：数据是另一份内存种子，
 * 关掉独立 API 页面照样有数据，改动还不持久，极难排查。
 *
 * 所以分工写死：Docker 里设 SERVE_API=true，API 和 SSR
 * 同容器同源；开发环境 API 只跑独立进程（3333），
 * 这里把 /api 转发过去。
 *
 * 为什么转发要写在 Express 层、不能只靠 proxy.conf.json：
 * 实测发现 dev server 里 SSR 与 proxy 的中间件顺序在不同
 * 环境下不保证——有的机器 proxy 先拦截，有的机器请求先落到
 * SSR 的 Express。在这里再转发一次，两种顺序最终都到达
 * 同一个独立 API 实例，顺序就无关紧要了。独立 API 没启动时
 * 返回 502 说明原因，让问题立刻暴露，而不是给一份假数据。
 */
if (process.env['SERVE_API'] === 'true') {
  app.use('/api', createCasesApiRouter());
} else {
  const apiTarget = new URL(
    process.env['API_TARGET'] ?? 'http://localhost:3333',
  );
  app.use('/api', (req, res) => {
    const proxyReq = httpRequest(
      {
        hostname: apiTarget.hostname,
        port: apiTarget.port,
        path: req.originalUrl,
        method: req.method,
        headers: { ...req.headers, host: apiTarget.host },
      },
      (proxyRes) => {
        const headers = { ...proxyRes.headers };
        delete headers['transfer-encoding'];
        delete headers['connection'];
        res.writeHead(proxyRes.statusCode ?? 502, headers);
        proxyRes.pipe(res);
      },
    );
    proxyReq.on('error', () => {
      if (!res.headersSent) {
        res.status(502).json({
          error:
            '无法连接独立 API（localhost:3333）：开发环境请用 npm run dev:all 同时启动前端和 API，Docker 里设 SERVE_API=true',
        });
      } else {
        res.end();
      }
    });
    req.pipe(proxyReq);
  });
}

/**
 * Federation manifest：remote 地址运行时注入，不写死在构建产物里。
 * 本地开发默认 localhost:4201；生产在 Render 上设
 * CASES_REMOTE_URL=https://<remote 服务>/remoteEntry.json。
 * 这样换 remote 部署地址不用重新构建 host。
 */
app.get('/federation.manifest.json', (_req, res) => {
  res.json({
    cases:
      process.env['CASES_REMOTE_URL'] ??
      'http://localhost:4201/remoteEntry.json',
  });
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use('/**', (req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id'] || process.env['SERVE_API'] === 'true') {
  const port = process.env['PORT'] || 4000;
  app.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);