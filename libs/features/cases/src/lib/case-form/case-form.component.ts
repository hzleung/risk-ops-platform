import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ConfigService } from '@risk-ops/core';
import {
  CasesStore,
  RiskLevel,
  toErrorMessage,
} from '@risk-ops/shared-data-access';

@Component({
  selector: 'app-case-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>新建案件</h2>
    <form [formGroup]="form" (ngSubmit)="onSubmit()">
      <p>
        <label for="title">标题</label><br />
        <input id="title" type="text" formControlName="title" />
        @if (form.controls.title.touched && form.controls.title.hasError('required')) {
          <span>标题必填</span>
        }
        @if (form.controls.title.touched && form.controls.title.hasError('minlength')) {
          <span>标题至少 {{ titleMin() }} 个字</span>
        }
      </p>
      <p>
        <label for="riskLevel">风险等级</label><br />
        <select id="riskLevel" formControlName="riskLevel">
          <option value="high">高</option>
          <option value="medium">中</option>
          <option value="low">低</option>
        </select>
      </p>
      <p>
        <label for="note">备注（高风险必填）</label><br />
        <input id="note" type="text" formControlName="note" />
        @if (form.controls.note.touched && form.controls.note.hasError('required')) {
          <span>高风险案件须填写备注</span>
        }
      </p>
      @if (submitError(); as error) {
        <p role="alert">提交失败：{{ error }}</p>
      }
      <button type="submit" [disabled]="form.invalid || submitting()">
        {{ submitting() ? '提交中…' : '创建案件' }}
      </button>
      <a routerLink="/cases">取消</a>
    </form>
  `,
})
export class CaseFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(CasesStore);
  private readonly router = inject(Router);
  private readonly config = inject(ConfigService);
  private readonly destroyRef = inject(DestroyRef);

  // 标题最小长度是动态的，跟 riskLevel 走，
  // 用 signal 存，OnPush 下模板才能跟着变
  private readonly titleMinState = signal(4);
  protected readonly titleMin = this.titleMinState.asReadonly();

  // 提交是异步的（等服务端确认）：submitting 防重复点击，
  // submitError 显示服务端返回的失败原因（比如 403 没权限）
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);

  // 注意 riskLevel 不用 'medium' as const：写成 as RiskLevel，
  // 值的类型才是完整的联合类型，后面 riskLevel === 'high' 的比较
  // 才不会被 TS 判成“不可能成立的比较”而报错。
  // 表单里没有 status 字段：新建案件的状态由服务端定为 pending，
  // 想改状态去详情页流转，不在创建时选。
  protected readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(4)]],
    riskLevel: ['medium' as RiskLevel],
    note: [''],
  });

  ngOnInit(): void {
    // 以前这里要先 loadCases，免得前端算 id 算出 CASE-001；
    // 现在 id 由服务端分配，表单不用预加载任何数据
    this.applyDynamicValidators();
    // 风险等级一变，校验规则跟着变：
    // 高风险标题至少 8 个字、备注必填，其他等级标题 4 个字、备注可空
    // 注意：takeUntilDestroyed() 不传参只能用在 constructor / 字段初始化里，
    // ngOnInit 不是注入上下文，直接调会报 NG0203；
    // 传 DestroyRef 进去才行（详情页就是这么写的）
    this.form.controls.riskLevel.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.applyDynamicValidators());
  }

  private applyDynamicValidators(): void {
    const risk = this.form.controls.riskLevel.value;
    const min = this.config.titleMinLength(risk);
    this.titleMinState.set(min);
    this.form.controls.title.setValidators([
      Validators.required,
      Validators.minLength(min),
    ]);
    // updateValueAndValidity 立即重算，不等下一次输入；
    // emitEvent: false 避免触发 valueChanges 引起循环
    this.form.controls.title.updateValueAndValidity({ emitEvent: false });

    const note = this.form.controls.note;
    if (risk === 'high') {
      note.setValidators([Validators.required, Validators.minLength(4)]);
    } else {
      note.clearValidators();
    }
    note.updateValueAndValidity({ emitEvent: false });
  }

  protected onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { title, riskLevel, note } = this.form.getRawValue();
    this.submitting.set(true);
    this.submitError.set(null);
    this.store
      .addCase({
        title,
        riskLevel,
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        // 服务端确认了才跳详情页，id 是服务端分配的
        next: (created) => {
          void this.router.navigate(['/cases', created.id]);
        },
        error: (error) => {
          this.submitting.set(false);
          this.submitError.set(toErrorMessage(error));
        },
      });
  }
}
