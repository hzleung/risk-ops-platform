import {
  DEFAULT_CONFIG,
  mergeConfig,
} from '@risk-ops/core';
import {
  canTransition,
  filterCases,
} from '@risk-ops/shared-data-access';
import { createAuditEntry } from '@risk-ops/shared-data-access';
import { MOCK_CASES } from './testing/mock-cases';

// 纯 TS 领域逻辑的单测：不依赖 Angular、不进 TestBed，
// 就是普通函数调用，最便宜、最稳的测试。
describe('filterCases', () => {
  it('空关键词返回全部 8 件（返回的是拷贝，改它不影响原数组）', () => {
    const result = filterCases(MOCK_CASES, '');
    expect(result.length).toBe(8);
    expect(result).not.toBe(MOCK_CASES);
  });

  it('按标题搜“洗钱”只剩 CASE-001；按编号搜不区分大小写', () => {
    expect(filterCases(MOCK_CASES, '洗钱').map((c) => c.id)).toEqual([
      'CASE-001',
    ]);
    expect(filterCases(MOCK_CASES, 'case-002').map((c) => c.id)).toEqual([
      'CASE-002',
    ]);
  });

  it('搜不到返回空数组', () => {
    expect(filterCases(MOCK_CASES, '不存在的词')).toEqual([]);
  });
});

describe('状态机 canTransition', () => {
  it('pending 可以去 reviewing、可以关闭', () => {
    expect(canTransition('pending', 'reviewing')).toBe(true);
    expect(canTransition('pending', 'closed')).toBe(true);
  });

  it('reviewing 可以重新打开、可以关闭', () => {
    expect(canTransition('reviewing', 'pending')).toBe(true);
    expect(canTransition('reviewing', 'closed')).toBe(true);
  });

  it('closed 是终态：去哪都不行', () => {
    expect(canTransition('closed', 'pending')).toBe(false);
    expect(canTransition('closed', 'reviewing')).toBe(false);
    expect(canTransition('closed', 'closed')).toBe(false);
  });
});

describe('createAuditEntry', () => {
  it('编号按顺序编，字段齐全', () => {
    const first = createAuditEntry(
      'case.created',
      'reviewer',
      '新建案件：测试',
      'CASE-009',
    );
    const second = createAuditEntry(
      'case.status_changed',
      'admin',
      'pending → closed',
      'CASE-001',
    );
    expect(first.id).toMatch(/^AUD-\d{4}$/);
    expect(second.id).toMatch(/^AUD-\d{4}$/);
    expect(Number(second.id.slice(4))).toBe(Number(first.id.slice(4)) + 1);
    expect(first.action).toBe('case.created');
    expect(first.actor).toBe('reviewer');
    expect(first.caseId).toBe('CASE-009');
    expect(typeof first.at).toBe('string');
  });
});

describe('mergeConfig', () => {
  it('只给一部分时，没给的字段继续用默认值', () => {
    const merged = mergeConfig(DEFAULT_CONFIG, {
      features: { auditLog: false },
    });
    expect(merged.features.auditLog).toBe(false);
    expect(merged.features.caseCreate).toBe(true);
    expect(merged.validation.titleMinLength.high).toBe(8);
  });
});
