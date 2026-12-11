import { provideHttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService, ConfigService } from '@risk-ops/core';
import {
  FeatureFlagDirective,
  HasPermissionDirective,
} from '@risk-ops/shared-ui';

// 宿主组件：指令本身不能单独测，
// 得放在一个真实模板里，看它到底渲染了还是藏起来了。
@Component({
  standalone: true,
  imports: [HasPermissionDirective, FeatureFlagDirective],
  template: `
    <button *appHasPermission="'cases.transition'">流转按钮</button>
    <button *appHasPermission="'audit.view'">审计按钮</button>
    <p *appFeatureFlag="'auditLog'">审计功能已开启</p>
  `,
})
class HostComponent {
  readonly auth = inject(AuthService);
  readonly config = inject(ConfigService);
}

describe('HasPermissionDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let auth: AuthService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient()],
    });
    fixture = TestBed.createComponent(HostComponent);
    auth = TestBed.inject(AuthService);
    fixture.detectChanges();
  });

  function hasText(text: string): boolean {
    return fixture.nativeElement.textContent.includes(text);
  }

  it('默认 reviewer：能看到流转按钮，看不到审计按钮', () => {
    expect(auth.currentRole()).toBe('reviewer');
    expect(hasText('流转按钮')).toBe(true);
    expect(hasText('审计按钮')).toBe(false);
  });

  it('切到 analyst：流转按钮也藏起来了', () => {
    auth.setRole('analyst');
    fixture.detectChanges();
    expect(hasText('流转按钮')).toBe(false);
  });

  it('切到 admin：审计按钮出现', () => {
    auth.setRole('admin');
    fixture.detectChanges();
    expect(hasText('审计按钮')).toBe(true);
  });
});

describe('FeatureFlagDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let config: ConfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient()],
    });
    fixture = TestBed.createComponent(HostComponent);
    config = TestBed.inject(ConfigService);
    fixture.detectChanges();
  });

  it('开关开着显示，关掉就藏起来', () => {
    expect(fixture.nativeElement.textContent).toContain('审计功能已开启');
    config.setFeatureFlag('auditLog', false);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('审计功能已开启');
  });
});