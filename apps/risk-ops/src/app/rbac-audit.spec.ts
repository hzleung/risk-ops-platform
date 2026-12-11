import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  AuditService,
  CasesStore,
  CaseService,
} from '@risk-ops/shared-data-access';
import { AuthService, hasPermission } from '@risk-ops/core';
import { FakeCaseService } from './testing/fake-case.service';

describe('RBAC 权限表（纯 TS，不依赖 Angular）', () => {
  it('analyst 只读：能看案件，不能新建、不能流转、不能看审计', () => {
    expect(hasPermission('analyst', 'cases.view')).toBe(true);
    expect(hasPermission('analyst', 'cases.create')).toBe(false);
    expect(hasPermission('analyst', 'cases.transition')).toBe(false);
    expect(hasPermission('analyst', 'audit.view')).toBe(false);
  });

  it('reviewer 能新建、能流转，但看不了审计', () => {
    expect(hasPermission('reviewer', 'cases.create')).toBe(true);
    expect(hasPermission('reviewer', 'cases.transition')).toBe(true);
    expect(hasPermission('reviewer', 'audit.view')).toBe(false);
  });

  it('admin 全有', () => {
    expect(hasPermission('admin', 'audit.view')).toBe(true);
    expect(hasPermission('admin', 'cases.transition')).toBe(true);
  });
});

describe('AuthService 默认角色', () => {
  it('默认是 reviewer：Batch 5 的流转演示不用先切角色就能跑', () => {
    TestBed.configureTestingModule({});
    const auth = TestBed.inject(AuthService);
    expect(auth.currentRole()).toBe('reviewer');
    expect(auth.can('cases.transition')).toBe(true);
    auth.setRole('analyst');
    expect(auth.can('cases.transition')).toBe(false);
    expect(auth.can('cases.view')).toBe(true);
  });
});

describe('审计日志跟着 store 走', () => {
  let store: InstanceType<typeof CasesStore>;
  let audit: AuditService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CaseService, useValue: new FakeCaseService() }],
    });
    store = TestBed.inject(CasesStore);
    audit = TestBed.inject(AuditService);
    store.loadCases();
  });

  it('新建案件记一条 case.created，操作人是当前角色', async () => {
    const created = await firstValueFrom(
      store.addCase({
        title: '新案件测试',
        riskLevel: 'low',
      }),
    );
    expect(created.id).toBe('CASE-009');
    expect(audit.entries().length).toBe(1);
    expect(audit.entries()[0].action).toBe('case.created');
    expect(audit.entries()[0].caseId).toBe('CASE-009');
    expect(audit.entries()[0].actor).toBe('reviewer');
  });

  it('流转成功记 case.status_changed，被服务端拒记 case.status_rejected、状态不变', async () => {
    await firstValueFrom(store.updateStatus('CASE-001', 'closed'));
    await expect(
      firstValueFrom(store.updateStatus('CASE-001', 'pending')),
    ).rejects.toMatchObject({ status: 409 });
    const actions = audit.entries().map((e) => e.action);
    expect(actions).toEqual(['case.status_changed', 'case.status_rejected']);
    expect(audit.entries()[1].detail).toContain('closed → pending');
    expect(audit.entries()[1].caseId).toBe('CASE-001');
  });
});
