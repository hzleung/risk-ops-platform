import { appRoutes } from './app.routes';

describe('appRoutes', () => {
  it('cases/new 必须在 cases/:id 之前，否则 new 会被当成 id', () => {
    const paths = appRoutes.map((r) => r.path);
    const newIndex = paths.indexOf('cases/new');
    const detailIndex = paths.indexOf('cases/:id');
    expect(newIndex).toBeGreaterThan(-1);
    expect(detailIndex).toBeGreaterThan(-1);
    expect(newIndex).toBeLessThan(detailIndex);
  });

  it('有 dashboard、cases、cases/new、cases/:id 四条业务路由', () => {
    const paths = appRoutes.map((r) => r.path);
    expect(paths).toContain('dashboard');
    expect(paths).toContain('cases');
    expect(paths).toContain('cases/new');
    expect(paths).toContain('cases/:id');
  });
});