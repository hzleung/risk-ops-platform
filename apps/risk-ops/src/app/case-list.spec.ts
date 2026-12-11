import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { CaseListComponent } from '@risk-ops/features-cases';
import { CaseService } from '@risk-ops/shared-data-access';
import { FakeCaseService } from './testing/fake-case.service';

// 列表组件测试：不测模板细节，只测“搜了之后行数变了”。
// 注意：zoneless + Vitest 里 fakeAsync/tick 跑不起来，
// 这里等 400ms 真实时间（搜索防抖是 300ms），和 Batch 3 的做法一致。
describe('CaseListComponent 搜索', () => {
  let fixture: ComponentFixture<CaseListComponent>;
  let searchControl: FormControl<string>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CaseListComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        // 数据层用假 API，不发真 HTTP；provideHttpClient 留给 ConfigService
        { provide: CaseService, useValue: new FakeCaseService() },
      ],
    });
    fixture = TestBed.createComponent(CaseListComponent);
    fixture.detectChanges();
    searchControl = (
      fixture.componentInstance as unknown as {
        searchControl: FormControl<string>;
      }
    ).searchControl;
  });

  function rowCount(): number {
    return fixture.nativeElement.querySelectorAll('tbody tr').length;
  }

  it('首屏 8 行', () => {
    expect(rowCount()).toBe(8);
  });

  it('搜“洗钱”：等防抖过去，只剩 1 行', async () => {
    searchControl.setValue('洗钱');
    await new Promise((resolve) => setTimeout(resolve, 400));
    fixture.detectChanges();
    expect(rowCount()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('CASE-001');
  });

  it('搜不到的词：空态行出现', async () => {
    searchControl.setValue('不存在的词');
    await new Promise((resolve) => setTimeout(resolve, 400));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('没有符合条件的案件');
  });
});
