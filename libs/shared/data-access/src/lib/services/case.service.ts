import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CaseItem,
  CaseStatus,
  CreateCasePayload,
} from '../models/case.model';

// Batch 11 起：service 真发 HTTP，不再返回 Mock。
// 它只做“调接口”这一件事，不持有状态、不做重试、不翻译错误——
// 那些是 store 的事。接口形状和 libs/server/cases-api 一一对应。
//
// baseUrl 用相对路径 /api，不写死 localhost:3333：
// 开发时 dev server 用 proxy 把 /api 转发到 API 服务器，
// Docker 里和 SSR 同源。换环境（域名、网关）不用改代码。
@Injectable({ providedIn: 'root' })
export class CaseService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  getCases(): Observable<CaseItem[]> {
    return this.http.get<CaseItem[]>(`${this.baseUrl}/cases`);
  }

  getCaseById(id: string): Observable<CaseItem> {
    return this.http.get<CaseItem>(`${this.baseUrl}/cases/${id}`);
  }

  // id 由服务端分配，返回的才是完整案件
  createCase(payload: CreateCasePayload): Observable<CaseItem> {
    return this.http.post<CaseItem>(`${this.baseUrl}/cases`, payload);
  }

  // 状态机服务端裁决：非法流转返回 409，错误原样抛给调用方
  updateStatus(id: string, status: CaseStatus): Observable<CaseItem> {
    return this.http.patch<CaseItem>(`${this.baseUrl}/cases/${id}/status`, {
      status,
    });
  }
}
