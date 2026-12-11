import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import {
  ConfigService,
  DEFAULT_CONFIG,
  getTitleMinLength,
  isFeatureEnabled,
} from '@risk-ops/core';
import { CaseFormComponent } from '@risk-ops/features-cases';

describe('配置纯函数', () => {
  it('标题最小长度：高风险 8 字，其他 4 字', () => {
    expect(getTitleMinLength(DEFAULT_CONFIG, 'high')).toBe(8);
    expect(getTitleMinLength(DEFAULT_CONFIG, 'medium')).toBe(4);
    expect(getTitleMinLength(DEFAULT_CONFIG, 'low')).toBe(4);
  });

  it('开关默认全开；自定义配置可以关掉 auditLog', () => {
    expect(isFeatureEnabled(DEFAULT_CONFIG, 'auditLog')).toBe(true);
    expect(
      isFeatureEnabled(
        {
          ...DEFAULT_CONFIG,
          features: { ...DEFAULT_CONFIG.features, auditLog: false },
        },
        'auditLog',
      ),
    ).toBe(false);
  });
});

describe('ConfigService', () => {
  let service: ConfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient()],
    });
    service = TestBed.inject(ConfigService);
  });

  it('默认配置：auditLog 开着，高风险标题至少 8 字', () => {
    expect(service.isEnabled('auditLog')).toBe(true);
    expect(service.titleMinLength('high')).toBe(8);
  });

  it('setFeatureFlag 可以运行期改开关，不用重启', () => {
    service.setFeatureFlag('caseCreate', false);
    expect(service.isEnabled('caseCreate')).toBe(false);
  });
});

describe('新建表单动态校验', () => {
  let fixture: ComponentFixture<CaseFormComponent>;
  // form 在组件里是 protected，测试里用类型断言取出来
  let form: FormGroup;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CaseFormComponent],
      providers: [provideHttpClient(), provideRouter([])],
    });
    fixture = TestBed.createComponent(CaseFormComponent);
    fixture.detectChanges();
    form = (
      fixture.componentInstance as unknown as { form: FormGroup }
    ).form;
  });

  it('默认中风险：标题 4 个字就能过', () => {
    form.controls['title'].setValue('四字标题');
    expect(form.controls['title'].valid).toBe(true);
  });

  it('切到高风险：标题不到 8 字不通过，备注也变成必填', () => {
    form.controls['riskLevel'].setValue('high');
    form.controls['title'].setValue('六个字标题');
    expect(form.controls['title'].hasError('minlength')).toBe(true);
    expect(form.controls['note'].hasError('required')).toBe(true);
    expect(form.invalid).toBe(true);

    form.controls['title'].setValue('八个字的标题内容');
    form.controls['note'].setValue('已核对资金来源');
    expect(form.valid).toBe(true);
  });

  it('切回中风险：备注又变回可空', () => {
    form.controls['riskLevel'].setValue('high');
    form.controls['riskLevel'].setValue('medium');
    expect(form.controls['note'].hasError('required')).toBe(false);
  });
});