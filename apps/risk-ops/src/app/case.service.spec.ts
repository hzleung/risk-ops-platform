import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CaseService } from '@risk-ops/shared-data-access';
import { MOCK_CASES } from './testing/mock-cases';

// CaseService 现在真发 HTTP，测试就测 HTTP 的形状：
// 方法对不对、URL 对不对、请求体对不对、错误有没有原样抛回。
// 不起真服务器，HttpTestingController 在内存里拦截请求。
describe('CaseService（真 HTTP 形状）', () => {
  let service: CaseService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CaseService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getCases 发 GET /api/cases', () => {
    let result: unknown;
    service.getCases().subscribe((cases) => (result = cases));
    const req = httpMock.expectOne('/api/cases');
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_CASES);
    expect(result).toEqual(MOCK_CASES);
  });

  it('createCase 发 POST /api/cases，带上请求体', () => {
    service
      .createCase({
        title: '新客户大额交易复核',
        riskLevel: 'high',
        note: '金额异常',
      })
      .subscribe();
    const req = httpMock.expectOne('/api/cases');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      title: '新客户大额交易复核',
      riskLevel: 'high',
      note: '金额异常',
    });
    req.flush(
      {
        id: 'CASE-009',
        title: '新客户大额交易复核',
        status: 'pending',
        riskLevel: 'high',
        note: '金额异常',
      },
      { status: 201, statusText: 'Created' },
    );
  });

  it('updateStatus 发 PATCH /api/cases/:id/status', () => {
    service.updateStatus('CASE-001', 'closed').subscribe();
    const req = httpMock.expectOne('/api/cases/CASE-001/status');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'closed' });
    req.flush({
      id: 'CASE-001',
      title: '疑似洗钱交易复核',
      status: 'closed',
      riskLevel: 'high',
    });
  });

  it('服务端 409 时错误原样抛回给调用方', () => {
    let caught: unknown;
    service.updateStatus('CASE-003', 'pending').subscribe({
      error: (error) => (caught = error),
    });
    const req = httpMock.expectOne('/api/cases/CASE-003/status');
    req.flush(
      { error: '案件 CASE-003 当前状态是 closed，不能流转到 pending' },
      { status: 409, statusText: 'Conflict' },
    );
    expect(caught).toMatchObject({ status: 409 });
  });
});
