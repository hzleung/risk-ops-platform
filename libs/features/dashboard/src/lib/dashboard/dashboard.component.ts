import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CasesStore } from '@risk-ops/shared-data-access';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>工作台</h2>
    @if (store.error(); as error) {
      <p role="alert">
        加载失败：{{ error }}
        <button (click)="store.loadCases()">重试</button>
      </p>
    }
    @if (store.loading() && store.total() === 0) {
      <p>加载中…</p>
    } @else {
      <p>待处理 {{ store.pendingCount() }} / 共 {{ store.total() }} 件，高风险 {{ store.highRiskCount() }} 件，待处理占比 {{ store.pendingRate() }}%</p>
      <p>数据来自 API，和案件列表是同一份状态：在列表页改了状态，这里跟着变。</p>
    }
  `,
})
export class DashboardComponent {
  protected readonly store = inject(CasesStore);

  constructor() {
    // 没数据且没失败过才自动加载；失败后只靠用户点“重试”
    if (this.store.total() === 0 && !this.store.error()) {
      this.store.loadCases();
    }
  }
}
