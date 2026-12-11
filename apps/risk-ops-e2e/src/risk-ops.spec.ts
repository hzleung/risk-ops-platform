import { test, expect, type Page } from '@playwright/test';

// E2E 跑的是真浏览器 + 真 dev 服务器 + 真 API 服务器
// （playwright.config.ts 的 webServer 会先起 risk-ops-api 和 risk-ops）。
// 只跑 chromium：firefox 也在配置里，但本地验证一个浏览器就够了，
// CI 再全跑。
// 注意：数据现在在 API 服务端、跨用例共享（新建的案件、改过的状态
// 都留着），每个用例开始前先调 /api/__reset 回到种子状态，
// CASE-009、待处理 3 件这些断言才能每次都成立。

test.beforeEach(async ({ request }) => {
  await request.post('http://localhost:3333/api/__reset');
});

// page.goto 只等到 load 事件，此时懒加载的 chunk 可能还在下载，
// 水合没完成就 fill/selectOption 只会改 DOM 的值、进不了 Angular，
// 冷启动的 dev 服务器上尤其容易撞上。等网络安静（chunk 下完、500ms
// 无请求）再操作，就不依赖机器快慢了。
// 注意：不要用 getAllAngularTestabilities 等应用稳定——
// zoneless 下它不存在，会一直等到超时。
async function waitForApp(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
}

test('根路径跳到工作台，显示待处理 3 / 共 8 件（SSR 直出，浏览器不重复请求）', async ({
  page,
}) => {
  let apiCalls = 0;
  page.on('request', (req) => {
    if (req.url().includes('/api/cases')) {
      apiCalls++;
    }
  });
  await page.goto('/');
  await waitForApp(page);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByText('待处理 3 / 共 8 件，高风险 3 件，待处理占比 38%'),
  ).toBeVisible();
  // 数据是 SSR 取好随 HTML 下发的（TransferState），
  // 浏览器水合时直接复用，不该再发 /api/cases
  expect(apiCalls).toBe(0);
});

test('案件列表：8 行，搜“洗钱”剩 1 行', async ({ page }) => {
  await page.goto('/cases');
  await waitForApp(page);
  await expect(page.locator('tbody tr')).toHaveCount(8);
  await page.getByPlaceholder('搜索案件编号或标题').fill('洗钱');
  // 搜索防抖 300ms，等一等再断言行数
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.getByText('CASE-001')).toBeVisible();
});

test('点标题进详情页，能看到状态和流转按钮', async ({ page }) => {
  await page.goto('/cases');
  await waitForApp(page);
  await page.getByRole('link', { name: '疑似洗钱交易复核' }).click();
  await expect(page).toHaveURL('/cases/CASE-001');
  await expect(
    page.getByRole('heading', { name: /CASE-001/ }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '开始复核' })).toBeVisible();
  await expect(page.getByRole('button', { name: '关闭案件' })).toBeVisible();
});

test('新建案件：中风险 4 字标题提交后跳到 CASE-009 详情页', async ({
  page,
}) => {
  await page.goto('/cases/new');
  await waitForApp(page);
  await page.locator('#title').fill('四字标题');
  await page.getByRole('button', { name: '创建案件' }).click();
  await expect(page).toHaveURL('/cases/CASE-009');
  await expect(
    page.getByRole('heading', { name: /CASE-009/ }),
  ).toBeVisible();
});

test('新建案件：高风险标题不到 8 字、备注空着，提交按钮是灰的', async ({
  page,
}) => {
  await page.goto('/cases/new');
  await waitForApp(page);
  await page.locator('#riskLevel').selectOption('high');
  await page.locator('#title').fill('六个字标题');
  // 校验提示只在字段 touched 后才显示：点一下备注框再点标题栏，
  // 让两个字段都失焦
  await page.locator('#note').click();
  await page.getByRole('heading', { name: '新建案件' }).click();
  await expect(page.getByText('标题至少 8 个字')).toBeVisible();
  await expect(page.getByText('高风险案件须填写备注')).toBeVisible();
  await expect(
    page.getByRole('button', { name: '创建案件' }),
  ).toBeDisabled();
});

test('默认 reviewer 直接进 /audit 会被拦回工作台', async ({ page }) => {
  await page.goto('/audit');
  await waitForApp(page);
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('切到 admin：顶栏出现审计日志入口，点进去能看到审计页', async ({
  page,
}) => {
  await page.goto('/dashboard');
  await waitForApp(page);
  await expect(
    page.getByRole('link', { name: '审计日志' }),
  ).toHaveCount(0);
  await page.locator('header select').selectOption('admin');
  await expect(page.getByRole('link', { name: '审计日志' })).toBeVisible();
  await page.getByRole('link', { name: '审计日志' }).click();
  await expect(page).toHaveURL('/audit');
  await expect(
    page.getByRole('heading', { name: '审计日志' }),
  ).toBeVisible();
});

test('关闭案件后整页刷新回工作台，待处理从 3 变成 2（数据在服务端）', async ({
  page,
}) => {
  await page.goto('/cases/CASE-001');
  await waitForApp(page);
  await page.getByRole('button', { name: '关闭案件' }).click();
  // 等 PATCH 回来、详情页状态更新（关闭后流转按钮全部消失）
  await expect(page.getByRole('button', { name: '关闭案件' })).toHaveCount(0);
  // 整页刷新：数据在服务端，刷新重新拉取，关闭结果还在。
  // Mock 时代这里只能点顶栏链接走路由，刷新 store 就重置了。
  await page.goto('/dashboard');
  await waitForApp(page);
  await expect(
    page.getByText('待处理 2 / 共 8 件，高风险 3 件，待处理占比 25%'),
  ).toBeVisible();
});