import { Role } from '@risk-ops/core'

export type AuditAction =
  | 'case.created'
  | 'case.status_changed'
  | 'case.status_rejected';

export interface AuditEntry {
  id: string;
  at: string;
  actor: Role;
  action: AuditAction;
  caseId?: string;
  detail: string;
}

let sequence = 0;
export function createAuditEntry(action: AuditAction, actor: Role, detail: string, caseId?: string): AuditEntry {
  sequence += 1;
  return {
    id: `AUD-${String(sequence).padStart(4, '0')}`,
    at: new Date().toISOString(),
    actor,
    action,
    caseId,
    detail
  }
}