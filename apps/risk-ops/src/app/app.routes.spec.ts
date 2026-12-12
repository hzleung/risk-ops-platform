import { appRoutes } from './app.routes';
import { permissionGuard } from '@risk-ops/core';

describe('appRoutes', () => {
  it('cases/new 必须在 cases/:id 之前，否则 new 会被当成 id', () => {
    const paths = appRoutes.map((r) => r.path);
    const newIndex = paths.indexOf('cases/new');
    const detailIndex = paths.indexOf('cases/:id');
    expect(newIndex).toBeGreaterThan(-1);
    expect(detailIndex).toBeGreaterThan(-1);
    expect(newIndex).toBeLessThan(detailIndex);
  });

  it('有 dashboard、cases、cases/new、cases/:id、audit 五条业务路由', () => {
    const paths = appRoutes.map((r) => r.path);
    expect(paths).toContain('dashboard');
    expect(paths).toContain('cases');
    expect(paths).toContain('cases/new');
    expect(paths).toContain('cases/:id');
    expect(paths).toContain('audit');
  });

  it('cases/new 挂了守卫、要 cases.create 权限；audit 挂了守卫、要 audit.view 权限', () => {
    const byPath = new Map(appRoutes.map((r) => [r.path, r]));
    const createRoute = byPath.get('cases/new');
    expect(createRoute?.canActivate).toContain(permissionGuard);
    expect(createRoute?.data?.['permission']).toBe('cases.create');
    const auditRoute = byPath.get('audit');
    expect(auditRoute?.canActivate).toContain(permissionGuard);
    expect(auditRoute?.data?.['permission']).toBe('audit.view');
  });
});