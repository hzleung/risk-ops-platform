import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, InjectionToken, makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import {
  catchError,
  EMPTY,
  Observable,
  pipe,
  retry,
  shareReplay,
  switchMap,
  tap,
  throwError,
  timer,
} from 'rxjs';
import {
  CaseItem,
  CaseStatus,
  CreateCasePayload,
  filterCases,
} from '../models/case.model';
import { CaseService } from '../services/case.service';
import { AuditService } from '../services/audit.service';

// 加载失败的重试间隔。做成注入令牌是为了单测能把它调成 0，
// 不用在测试里真等几秒；生产默认 1 秒。
export const CASES_RETRY_DELAY_MS = new InjectionToken<number>(
  'CASES_RETRY_DELAY_MS',
  { factory: () => 1000 },
);

type CasesState = {
  cases: CaseItem[];
  searchTerm: string;
  selectedId: string | null;
  loading: boolean;
  error: string | null;
  mutating: boolean;
};

// SSR 取到的数据通过 TransferState 随 HTML 下发给浏览器，
// 水合时直接复用，首屏不重复发请求
const CASES_STATE_KEY = makeStateKey<CaseItem[]>('cases');

const initialState: CasesState = {
  cases: [],
  searchTerm: '',
  selectedId: null,
  // 初始就是 loading：预渲染/首屏先显示“加载中”，
  // 而不是闪一下“共 0 件”这种错误数字
  loading: true,
  error: null,
  mutating: false,
};

// NgRx Signals Store：不用老 NgRx 的 action/reducer/effect 样板，
// state + computed + methods 三段就够了。
// 放在 shared-data-access 里：cases、dashboard、以后拆出去的
// 微前端 remote 都从这里拿同一份状态，不跨 feature 互相 import。
//
// Batch 11 起数据来自真 API，store 多了三件事：
// loading / error 状态、加载失败自动重试、写操作等服务端确认。
export const CasesStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed(({ cases, searchTerm, selectedId }) => ({
    filteredCases: computed(() => filterCases(cases(), searchTerm())),
    total: computed(() => cases().length),
    pendingCount: computed(
      () => cases().filter((c) => c.status === 'pending').length,
    ),
    highRiskCount: computed(
      () => cases().filter((c) => c.riskLevel === 'high').length,
    ),
    pendingRate: computed(() =>
      cases().length === 0
        ? 0
        : Math.round(
          (cases().filter((c) => c.status === 'pending').length /
            cases().length) *
          100,
        ),
    ),
    selectedCase: computed(
      () => cases().find((c) => c.id === selectedId()) ?? undefined,
    ),
  })),
  withMethods((store) => {
    const caseService = inject(CaseService);
    const audit = inject(AuditService);
    const platformId = inject(PLATFORM_ID);
    const retryDelayMs = inject(CASES_RETRY_DELAY_MS);
    const transferState = inject(TransferState);
    return {
      // rxMethod：把 Observable 接进 store。
      // 这一批先只在浏览器取数：预渲染 HTML 是“加载中”壳，
      // 水合后客户端再拉真数据。服务端取数（SSR 直出数据 +
      // TransferState 避免重复请求）是下一批的事。
      loadCases: rxMethod<void>(
        pipe(
          switchMap(() => {
            if (isPlatformBrowser(platformId) && transferState.hasKey(CASES_STATE_KEY)) {
              const cases = transferState.get(CASES_STATE_KEY, []);
              transferState.remove(CASES_STATE_KEY);
              patchState(store, { cases, loading: false, error: null });
              return EMPTY;
            }
            patchState(store, { loading: true, error: null });
            return caseService.getCases().pipe(
              // 网络断开（status 0）或服务端 5xx 才重试，最多 2 次；
              // 4xx 是请求本身的问题，重试多少次都一样，直接抛。
              // switchMap 保证连点重试时只保留最后一次请求。
              retry({
                count: 2,
                delay: (error) =>
                  isRetryable(error)
                    ? timer(retryDelayMs)
                    : throwError(() => error),
              }),
              tap((cases) => {
                patchState(store, { cases, loading: false });
                if (!isPlatformBrowser(platformId)) {
                  transferState.set(CASES_STATE_KEY, cases);
                }
              }),
              catchError((error) => {
                patchState(store, {
                  loading: false,
                  error: toErrorMessage(error),
                });
                return EMPTY;
              }),
            );
          }),
        ),
      ),
      setSearchTerm(term: string): void {
        patchState(store, { searchTerm: term });
      },
      selectCase(id: string | null): void {
        patchState(store, { selectedId: id });
      },
      // 写操作返回 Observable，调用方订阅拿结果（比如新建后跳详情页）。
      // 服务端确认了才更新本地状态、才记审计——乐观更新更快，
      // 但失败要回滚，演示版先用这种“确认后再改”的稳妥写法。
      addCase(payload: CreateCasePayload): Observable<CaseItem> {
        patchState(store, { mutating: true });
        return caseService.createCase(payload).pipe(
          tap((created) => {
            patchState(store, {
              cases: [...store.cases(), created],
              mutating: false,
            });
            audit.log(
              'case.created',
              `新建案件：${created.title}`,
              created.id,
            );
          }),
          catchError((error) => {
            patchState(store, { mutating: false });
            return throwError(() => error);
          }),
          // shareReplay + refCount: false —— 关键一行。
          // HttpClient 是冷 Observable：没人订阅就不发请求，
          // 订阅者中途退订（比如用户点完提交立刻切走页面，
          // 组件销毁触发 takeUntilDestroyed）请求会被取消，
          // 上面的 tap 永远不执行，store 不更新、审计不记。
          // refCount: false 让请求一旦启动就跑完，
          // 调用方退订只影响它自己收不收结果，不影响落库。
          shareReplay({ bufferSize: 1, refCount: false }),
        );
      },
      updateStatus(
        id: string,
        status: CaseStatus,
      ): Observable<CaseItem> {
        const current = store.cases().find((c) => c.id === id);
        patchState(store, { mutating: true });
        return caseService.updateStatus(id, status).pipe(
          tap((updated) => {
            patchState(store, {
              cases: store
                .cases()
                .map((c) => (c.id === id ? updated : c)),
              mutating: false,
            });
            audit.log(
              'case.status_changed',
              `${current?.status} → ${status}`,
              id,
            );
          }),
          catchError((error) => {
            patchState(store, { mutating: false });
            // 服务端 409 = 状态机拒绝。前端按钮本来就按 canTransition
            // 藏好了，走到这里说明数据在别处被改过（或有人绕过界面），
            // 记一条审计，方便以后查“谁对已关闭案件动了手”。
            if (
              error instanceof HttpErrorResponse &&
              error.status === 409 &&
              current
            ) {
              audit.log(
                'case.status_rejected',
                `${current.status} → ${status} 被服务端拒绝，状态未变`,
                id,
              );
            }
            return throwError(() => error);
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
      },
    };
  }),
);

function isRetryable(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    (error.status === 0 || error.status >= 500)
  );
}

// 把 HttpErrorResponse 翻译成给用户看的一句话。
// 服务端返回的 { error: '...' } 优先用——那是业务原因，比状态码有用。
export function toErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const serverMessage = (error.error as { error?: unknown } | null)?.error;
    if (typeof serverMessage === 'string' && serverMessage) {
      return serverMessage;
    }
    if (error.status === 0) {
      return '无法连接服务器，请确认 API 已启动（npm run dev:api）';
    }
    return `请求失败（HTTP ${error.status}），请稍后重试`;
  }
  return '请求失败，请稍后重试';
}
