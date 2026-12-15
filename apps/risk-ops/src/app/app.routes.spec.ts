import { appRoutes } from './app.routes';
import { permissionGuard } from '@risk-ops/core';

describe('appRoutes（host）', () => {
  it('有 dashboard、cases、audit 三条业务路由', () => {
    const paths = appRoutes.map((r) => r.path);
    expect(paths).toContain('dashboard');
    expect(paths).toContain('cases');
    expect(paths).toContain('audit');
  });

  it('cases 是远程加载的 remote 路由，不是本地组件', () => {
    const casesRoute = appRoutes.find((r) => r.path === 'cases');
    expect(casesRoute?.loadChildren).toBeTypeOf('function');
    expect(casesRoute?.component).toBeUndefined();
  });

  it('audit 挂了守卫、要 audit.view 权限', () => {
    const auditRoute = appRoutes.find((r) => r.path === 'audit');
    expect(auditRoute?.canActivate).toContain(permissionGuard);
    expect(auditRoute?.data?.['permission']).toBe('audit.view');
  });
});
