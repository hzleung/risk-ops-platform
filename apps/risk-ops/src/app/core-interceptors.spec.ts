import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  AUTH_TOKEN_KEY,
  authInterceptor,
  errorInterceptor,
  LoggerService,
} from '@risk-ops/core';

describe('core interceptors', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let logger: LoggerService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([authInterceptor, errorInterceptor]),
        ),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    logger = TestBed.inject(LoggerService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.removeItem(AUTH_TOKEN_KEY);
  });

  it('有 token 时加 Authorization', () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'test-123');
    http.get('/api/cases').subscribe({ error: () => undefined });
    const req = httpMock.expectOne('/api/cases');
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-123');
    req.flush([]);
  });

  it('没 token 时不加 Authorization', () => {
    http.get('/api/cases').subscribe({ error: () => undefined });
    const req = httpMock.expectOne('/api/cases');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
  });

  it('带上当前角色 x-user-role，API 服务端靠它做写权限校验', () => {
    http.get('/api/cases').subscribe({ error: () => undefined });
    const req = httpMock.expectOne('/api/cases');
    // 默认角色 reviewer（Batch 6 定死的）
    expect(req.request.headers.get('x-user-role')).toBe('reviewer');
    req.flush([]);
  });

  it('500 时记日志并把错误抛回去', () => {
    const errorSpy = vi.spyOn(logger, 'error');
    let caught = false;
    http.get('/api/cases').subscribe({
      error: () => {
        caught = true;
      },
    });
    const req = httpMock.expectOne('/api/cases');
    req.flush('fail', { status: 500, statusText: 'Server Error' });
    expect(caught).toBe(true);
    expect(errorSpy).toHaveBeenCalled();
  });
});
