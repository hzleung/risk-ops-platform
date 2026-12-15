import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { CasesStore } from '@risk-ops/shared-data-access';
import {
  FeatureFlagDirective,
  HasPermissionDirective,
} from '@risk-ops/shared-ui';

@Component({
  selector: 'app-case-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    HasPermissionDirective,
    FeatureFlagDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>案件列表</h2>
    <p *appFeatureFlag="'caseCreate'"><a *appHasPermission="'cases.create'" routerLink="/cases/new">+ 新建案件</a></p>
    <input
      type="search"
      placeholder="搜索案件编号或标题"
      [formControl]="searchControl"
    />
    @if (store.error(); as error) {
      <p role="alert">
        加载失败：{{ error }}
        <button (click)="store.loadCases()">重试</button>
      </p>
    }
    @if (store.loading() && store.total() === 0) {
      <p>加载中…</p>
    } @else {
      <table>
        <thead><tr><th>ID</th><th>标题</th><th>状态</th><th>风险</th></tr></thead>
        <tbody>
          @for (c of cases(); track c.id) {
            <tr><td>{{ c.id }}</td><td><a [routerLink]="['/cases', c.id]">{{ c.title }}</a></td><td>{{ c.status }}</td><td>{{ c.riskLevel }}</td></tr>
          } @empty {
            <tr><td colspan="4">没有符合条件的案件</td></tr>
          }
        </tbody>
      </table>
      <p>共 {{ cases().length }} 件，数据来自 API（GET /api/cases），搜索在本地过滤。</p>
    }
  `,
})
export class CaseListComponent {
  protected readonly store = inject(CasesStore);
  protected readonly cases = this.store.filteredCases;

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // 没数据且没失败过才自动加载；失败后只靠用户点“重试”，
    // 免得 API 挂了的时候切个页面就重试一轮
    if (this.store.total() === 0 && !this.store.error()) {
      this.store.loadCases();
    }
    // 防抖还放在组件的输入层：打字 300ms 没动静才进 store，
    // store 里只存关键词、只做过滤，不关心“等多久”
    this.searchControl.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        // 显式传 DestroyRef：remote 加载时不依赖注入上下文推断，
        // 和 case-form/case-detail 的写法保持一致
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((term) => this.store.setSearchTerm(term));
  }
}
