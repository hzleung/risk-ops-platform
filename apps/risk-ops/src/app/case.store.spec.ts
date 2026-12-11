import { TestBed } from '@angular/core/testing';
import { makeStateKey, TransferState } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import {
  CASES_RETRY_DELAY_MS,
  CasesStore,
  CaseItem,
  CaseService,
} from '@risk-ops/shared-data-access';
import { FakeCaseService } from './testing/fake-case.service';
import { MOCK_CASES } from './testing/mock-cases';

// store 测试用假 API：行为和真 API 一致（分配 id、409），
// 但不发真 HTTP。重试间隔调成 0，失败重试的测试不用真等。
describe('CasesStore（假 API）', () => {
  let store: InstanceType<typeof CasesStore>;
  let fake: FakeCaseService;

  beforeEach(() => {
    fake = new FakeCaseService();
    TestBed.configureTestingModule({
      providers: [
        { provide: CaseService, useValue: fake },
        { provide: CASES_RETRY_DELAY_MS, useValue: 0 },
      ],
    });
    store = TestBed.inject(CasesStore);
  });

  it('loadCases 后有 8 件，待处理 3 件，占比 38%，loading 关掉', () => {
    store.loadCases();
    expect(store.total()).toBe(8);
    expect(store.pendingCount()).toBe(3);
    expect(store.pendingRate()).toBe(38);
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('setSearchTerm 过滤：洗钱只剩 CASE-001', () => {
    store.loadCases();
    store.setSearchTerm('洗钱');
    expect(store.filteredCases().map((c) => c.id)).toEqual(['CASE-001']);
  });

  it('addCase 拿到服务端分配的 CASE-009，total 变成 9', async () => {
    store.loadCases();
    const created = await firstValueFrom(
      store.addCase({ title: '新案件测试', riskLevel: 'low' }),
    );
    expect(created.id).toBe('CASE-009');
    expect(created.status).toBe('pending');
    expect(store.total()).toBe(9);
  });

  it('状态流转：pending 可以关闭；closed 再流转被服务端 409 拒绝、状态不变', async () => {
    store.loadCases();
    const updated = await firstValueFrom(
      store.updateStatus('CASE-001', 'closed'),
    );
    expect(updated.status).toBe('closed');
    expect(store.pendingCount()).toBe(2);
    await expect(
      firstValueFrom(store.updateStatus('CASE-001', 'pending')),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      store.cases().find((c) => c.id === 'CASE-001')?.status,
    ).toBe('closed');
  });

  it('加载失败自动重试：第一次 500、第二次成功，数据照常进来', async () => {
    fake.getCasesFailuresBeforeSuccess = 1;
    store.loadCases();
    await vi.waitFor(() => expect(store.total()).toBe(8));
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
  });

  it('加载一直失败：重试用完后 error 有值、loading 关掉', async () => {
    fake.failGetCases = true;
    store.loadCases();
    await vi.waitFor(() => expect(store.error()).toBeTruthy());
    expect(store.loading()).toBe(false);
    expect(store.total()).toBe(0);
  });

  it('浏览器首屏复用 TransferState 里 SSR 带过来的数据，不发请求', () => {
    const transferState = TestBed.inject(TransferState);
    transferState.set(
      makeStateKey<CaseItem[]>('cases'),
      structuredClone(MOCK_CASES),
    );
    // 就算 API 是挂的，首屏也不该受影响——数据已经随 HTML 下发了
    fake.failGetCases = true;
    store.loadCases();
    expect(store.total()).toBe(8);
    expect(store.pendingCount()).toBe(3);
    expect(store.error()).toBeNull();
    expect(store.loading()).toBe(false);
  });
});