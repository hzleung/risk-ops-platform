const { withNativeFederation, shareAll } = require('@angular-architects/native-federation/config');

module.exports = withNativeFederation({
  name: 'cases',



  exposes: {
    './routes': './apps/cases-remote/src/app/remote-routes.ts',
    './audit': './apps/cases-remote/src/app/audit.ts',
  },

  // workspace lib 先不做 federation 共享（各自打包）：
  // 默认共享 mapped paths 会让 host 的 prerender 路由提取找不到 @risk-ops/core。
  // 共享状态契约是 Batch D 的事。
  sharedMappings: [],

  shared: {
    ...shareAll({ singleton: true, strictVersion: true, requiredVersion: 'auto' }),
  },

  skip: [
    'rxjs/ajax',
    'rxjs/fetch',
    'rxjs/testing',
    'rxjs/webSocket',
    // Add further packages you don't need at runtime
  ],

  // Please read our FAQ about sharing libs:
  // https://shorturl.at/jmzH0

  features: {
    // New feature for more performance and avoiding
    // issues with node libs. Comment this out to
    // get the traditional behavior:
    ignoreUnusedDeps: true
  }
});
