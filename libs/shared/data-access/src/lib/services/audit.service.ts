import { inject, Injectable, signal } from "@angular/core";
import { AuthService } from "@risk-ops/core";
import { AuditAction, AuditEntry, createAuditEntry } from "../models/audit.model";

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly auth = inject(AuthService);
  private readonly entriesState = signal<AuditEntry[]>([]);
  readonly entries = this.entriesState.asReadonly();

  log(action: AuditAction, detail: string, caseId: string): AuditEntry {
    const entry = createAuditEntry(
      action,
      this.auth.currentRole(),
      detail,
      caseId
    );
    this.entriesState.update(list => [...list, entry])
    return entry;
  }

  clear(): void {
    this.entriesState.set([]);
  }
}