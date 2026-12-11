import express, { NextFunction, Request, Response, Router } from "express";

export type CaseStatus = 'pending' | 'reviewing' | 'closed';
export type RiskLevel = 'high' | 'medium' | 'low';

export interface CaseItem {
  id: string;
  title: string;
  status: CaseStatus;
  riskLevel: RiskLevel;
  note?: string;
}

const SEED_CASES: CaseItem[] = [
  { id: 'CASE-001', title: '疑似洗钱交易复核', status: 'pending', riskLevel: 'high' },
  { id: 'CASE-002', title: '制裁名单命中核查', status: 'reviewing', riskLevel: 'medium' },
  { id: 'CASE-003', title: '客户尽调资料缺失', status: 'closed', riskLevel: 'low' },
  { id: 'CASE-004', title: '大额跨境汇款异常', status: 'pending', riskLevel: 'high' },
  { id: 'CASE-005', title: '客户身份信息过期', status: 'reviewing', riskLevel: 'low' },
  { id: 'CASE-006', title: '可疑交易报告复核', status: 'pending', riskLevel: 'medium' },
  { id: 'CASE-007', title: '贸易融资单据不符', status: 'reviewing', riskLevel: 'medium' },
  { id: 'CASE-008', title: '高风险国家业务尽调', status: 'closed', riskLevel: 'high' },
];

const STATUS_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  pending: ['reviewing', 'closed'],
  reviewing: ['pending', 'closed'],
  closed: [],
};

const WRITE_ROLES = ['reviewer', 'admin'];

export interface CaseApiOptions {
  delayMs?: number;
}

export function createCasesApiRouter(options: CaseApiOptions = {}): Router {
  const delayMs = options.delayMs ?? Number(process.env['API_DELAY_MS'] ?? 400);
  let cases: CaseItem[] = structuredClone(SEED_CASES);

  const router = express.Router();
  router.use(express.json());

  if (delayMs > 0) {
    router.use((_req, _res, next) => {
      setTimeout(next, delayMs);
    })
  }

  const requireWriteRole = (req: Request, res: Response, next: NextFunction) => {
    const role = req.header('x-user-role');
    if (!role || !WRITE_ROLES.includes(role)) {
      res.status(403).json({ error: '当前角色没有写权限（需要 reviewer 或 admin）' });
      return;
    }
    next();
  };

  router.get('/health', (_req, res) => {
    res.json({ ok: true, total: cases.length })
  });

  router.get('/cases', (_req, res) => {
    res.json(cases);
  });

  router.get('/cases/:id', (req, res) => {
    const id = req.params['id'];
    const found = cases.find((c) => c.id === id);
    if (!found) {
      res.status(404).json({ error: `案件 ${id} 不存在` });
      return;
    }
    res.json(found);
  });

  router.post('/cases', requireWriteRole, (req, res) => {
    const { title, riskLevel, note } = req.body ?? {};
    const error = validateCreate(title, riskLevel, note);
    if (error) {
      res.status(400).json({ error });
      return;
    }
    // id 由服务端分配。前端自己算 id 在多人/多标签页下必撞，
    // 之前「直接打开新建页算出 CASE-001」那类 bug 从根上消失。
    const created: CaseItem = {
      id: nextCaseId(cases),
      title: title.trim(),
      status: 'pending',
      riskLevel,
      ...(typeof note === 'string' && note.trim() ? { note: note.trim() } : {}),
    };
    cases = [...cases, created];
    res.status(201).json(created);
  });

  router.patch('/cases/:id/status', requireWriteRole, (req, res) => {
    const id = req.params['id'];
    const found = cases.find((c) => c.id === id);
    if (!found) {
      res.status(404).json({ error: `案件 ${id} 不存在` });
      return;
    }
    const to = req.body?.status as CaseStatus;
    if (!STATUS_TRANSITIONS[found.status].includes(to)) {
      res.status(409).json({
        error: `案件 ${found.id} 当前状态是 ${found.status}，不能流转到 ${to}`,
      });
      return;
    }
    found.status = to;
    res.json(found);
  });

  router.post('/__reset', (_req, res) => {
    cases = structuredClone(SEED_CASES);
    res.json({ ok: true, total: cases.length });
  });

  return router;
}

function validateCreate(title: unknown, riskLevel: unknown, note: unknown): string | null {
  if (typeof title !== 'string' || !title.trim()) {
    return '标题不能为空';
  }
  if (riskLevel !== 'high' && riskLevel !== 'medium' && riskLevel !== 'low') {
    return '风险等级必须是 high / medium / low';
  }
  const minLength = riskLevel === 'high' ? 8 : 4;
  if (title.trim().length < minLength) {
    return `标题至少 ${minLength} 个字`;
  }
  if (riskLevel === 'high' && (typeof note !== 'string' || !note.trim())) {
    return '高风险案件须填写备注';
  }
  return null;
}

function nextCaseId(cases: CaseItem[]): string {
  const max = cases.reduce(
    (n, c) => Math.max(n, Number(c.id.replace('CASE-', '')) || 0),
    0,
  );
  return `CASE-${String(max + 1).padStart(3, '0')}`;
}