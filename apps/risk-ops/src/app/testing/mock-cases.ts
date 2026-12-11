import { CaseItem } from "@risk-ops/cases-api";

// 种子数据：运行时数据来自 API（libs/server/cases-api 里有一份
// 同样的种子）。这里保留给预渲染参数和单测作假数据；
// Batch 12 做服务端取数后，它会从应用代码里移除。
export const MOCK_CASES: CaseItem[] = [
  { id: 'CASE-001', title: '疑似洗钱交易复核', status: 'pending', riskLevel: 'high' },
  { id: 'CASE-002', title: '制裁名单命中核查', status: 'reviewing', riskLevel: 'medium' },
  { id: 'CASE-003', title: '客户尽调资料缺失', status: 'closed', riskLevel: 'low' },
  { id: 'CASE-004', title: '大额跨境汇款异常', status: 'pending', riskLevel: 'high' },
  { id: 'CASE-005', title: '客户身份信息过期', status: 'reviewing', riskLevel: 'low' },
  { id: 'CASE-006', title: '可疑交易报告复核', status: 'pending', riskLevel: 'medium' },
  { id: 'CASE-007', title: '贸易融资单据不符', status: 'reviewing', riskLevel: 'medium' },
  { id: 'CASE-008', title: '高风险国家业务尽调', status: 'closed', riskLevel: 'high' },
];
