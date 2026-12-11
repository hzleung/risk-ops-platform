import { HttpErrorResponse } from '@angular/common/http';
import { defer, Observable, of, throwError } from 'rxjs';
import {
  canTransition,
  CaseItem,
  CaseStatus,
  CreateCasePayload
} from '@risk-ops/shared-data-access';
import { MOCK_CASES } from './mock-cases';

// 单测用的假 CaseService：行为模仿真 API（内存数据、服务端分配 id、
// 状态机非法流转 409），但不发真 HTTP。
// store/组件测试只关心自己的逻辑；HTTP 本身的形状（方法、URL、
// 请求体）由 case.service.spec 用 HttpTestingController 测。
export class FakeCaseService {
  private cases: CaseItem[] = structuredClone(MOCK_CASES);

  // 测试开关：模拟接口故障
  failGetCases = false;
  getCasesFailuresBeforeSuccess = 0;

  getCases(): Observable<CaseItem[]> {
    // defer：每次订阅才决定成功还是失败，模仿 HttpClient 的冷
    // Observable——store 的 retry 是靠“重新订阅”来重试的，
    // 重新订阅真 HttpClient 会重新发请求，这里也要重新判断。
    // 不加 defer 的话，第一次调用就把结果定死了，重试永远失败。
    return defer(() => {
      if (this.failGetCases || this.getCasesFailuresBeforeSuccess > 0) {
        if (this.getCasesFailuresBeforeSuccess > 0) {
          this.getCasesFailuresBeforeSuccess--;
        }
        return throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Server Error',
            }),
        );
      }
      return of(structuredClone(this.cases));
    });
  }

  getCaseById(id: string): Observable<CaseItem> {
    const found = this.cases.find((c) => c.id === id);
    return found
      ? of(structuredClone(found))
      : throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { error: `案件 ${id} 不存在` },
          }),
      );
  }

  createCase(payload: CreateCasePayload): Observable<CaseItem> {
    const max = this.cases.reduce(
      (n, c) => Math.max(n, Number(c.id.replace('CASE-', '')) || 0),
      0,
    );
    const created: CaseItem = {
      ...payload,
      id: `CASE-${String(max + 1).padStart(3, '0')}`,
      status: 'pending',
    };
    this.cases = [...this.cases, created];
    return of(structuredClone(created));
  }

  updateStatus(id: string, status: CaseStatus): Observable<CaseItem> {
    const found = this.cases.find((c) => c.id === id);
    if (!found) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 404,
            error: { error: `案件 ${id} 不存在` },
          }),
      );
    }
    if (!canTransition(found.status, status)) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              error: `案件 ${id} 当前状态是 ${found.status}，不能流转到 ${status}`,
            },
          }),
      );
    }
    found.status = status;
    return of(structuredClone(found));
  }
}
