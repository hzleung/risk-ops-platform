export type CaseStatus = 'pending' | 'reviewing' | 'closed';
export type RiskLevel = 'high' | 'medium' | 'low';

export interface CaseItem {
  id: string;
  title: string;
  status: CaseStatus;
  riskLevel: RiskLevel;
  // 高风险案件必填的备注，其他风险等级可空；
  // 老数据没有这个字段也能用，所以是可选的
  note?: string;
}

// 新建案件的请求体：id 和 status 由服务端定，前端不传。
// 以前前端自己算 id、自己选状态，接了真 API 后这两件事归服务端。
export interface CreateCasePayload {
  title: string;
  riskLevel: RiskLevel;
  note?: string;
}

// ---- 纯 TS 领域逻辑：不依赖 Angular，
// 以后转 React / 微前端时，这部分可以直接带走 ----

// 状态机：已关闭的案件不能再流转，其他状态之间可以互相流转 / 关闭
export const STATUS_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  pending: ['reviewing', 'closed'],
  reviewing: ['pending', 'closed'],
  closed: [],
};

export function canTransition(from: CaseStatus, to: CaseStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

export function filterCases(cases: CaseItem[], term: string): CaseItem[] {
  const keyword = term.trim().toLowerCase();
  if (!keyword) {
    return [...cases];
  }
  return cases.filter(
    (c) =>
      c.id.toLowerCase().includes(keyword) ||
      c.title.includes(term.trim()),
  );
}
