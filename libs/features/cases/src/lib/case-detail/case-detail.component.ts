import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CasesStore,
  CaseStatus,
  canTransition,
  toErrorMessage,
} from '@risk-ops/shared-data-access';
import { HasPermissionDirective } from '@risk-ops/shared-ui';

@Component({
  selector: 'app-case-detail',
  standalone: true,
  imports: [RouterLink, HasPermissionDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.selectedCase(); as c) {
      <h2>{{ c.id }} · {{ c.title }}</h2>
      <dl>
        <dt>状态</dt><dd>{{ c.status }}</dd>
        <dt>风险等级</dt><dd>{{ c.riskLevel }}</dd>
        @if (c.note) {
          <dt>备注</dt><dd>{{ c.note }}</dd>
        }
      </dl>
      @if (actionError(); as error) {
        <p role="alert">操作失败：{{ error }}</p>
      }
      <p>
        @if (canTransition(c.status, 'reviewing')) {
          <button *appHasPermission="'cases.transition'" [disabled]="store.mutating()" (click)="updateStatus('reviewing')">开始复核</button>
        }
        @if (canTransition(c.status, 'pending')) {
          <button *appHasPermission="'cases.transition'" [disabled]="store.mutating()" (click)="updateStatus('pending')">重新打开</button>
        }
        @if (canTransition(c.status, 'closed')) {
          <button *appHasPermission="'cases.transition'" [disabled]="store.mutating()" (click)="updateStatus('closed')">关闭案件</button>
        }
      </p>
    } @else if (store.loading()) {
      <p>加载中…</p>
    } @else if (store.error(); as error) {
      <p role="alert">
        加载失败：{{ error }}
        <button (click)="store.loadCases()">重试</button>
      </p>
    } @else {
      <h2>案件不存在</h2>
      <p>这个编号没有对应的案件，可能是链接错了，或者案件已被删除。</p>
    }
    <p><a routerLink="/cases">← 返回案件列表</a></p>
  `,
})
export class CaseDetailComponent implements OnInit {
  protected readonly store = inject(CasesStore);
  protected readonly canTransition = canTransition;

  // 流转失败的原因（比如服务端 409 拒绝）显示在按钮上方
  protected readonly actionError = signal<string | null>(null);

  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    // 直接打开详情页（刷新/外链）时 store 是空的，先加载再选；
    // selectedCase 是 computed，数据到了自动出现，不用手动等
    if (this.store.total() === 0 && !this.store.error()) {
      this.store.loadCases();
    }
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.store.selectCase(params.get('id')));
  }

  protected updateStatus(status: CaseStatus): void {
    const selected = this.store.selectedCase();
    if (!selected) {
      return;
    }
    this.actionError.set(null);
    // 按钮按 canTransition 藏好了，正常点不到非法流转；
    // 真被服务端拒了（409），把原因显示出来，状态保持不变
    this.store
      .updateStatus(selected.id, status)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error) => this.actionError.set(toErrorMessage(error)),
      });
  }
}
