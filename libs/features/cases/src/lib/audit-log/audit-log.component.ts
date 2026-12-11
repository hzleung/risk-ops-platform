import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AuditService } from "@risk-ops/shared-data-access";

@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>审计日志</h2>
    <p>只记录“谁在什么时候对哪个案件做了什么”，不含客户敏感字段。最新在最上面。</p>
    <table>
      <thead>
        <tr>
          <th>编号</th>
          <th>时间</th>
          <th>操作人角色</th>
          <th>动作</th>
          <th>案件</th>
          <th>详情</th>
        </tr>
      </thead>
      <tbody>
        @for (e of entries(); track e.id) {
          <tr>
            <td>{{ e.id }}</td>
            <td>{{ e.at }}</td>
            <td>{{ e.actor }}</td>
            <td>{{ e.action }}</td>
            <td>{{ e.caseId }}</td>
            <td>{{ e.detail }}</td>
          </tr>
        } @empty {
          <tr>
            <td>暂无审计记录——新建案件或流转一次状态，这里就会多一条。</td>
          </tr>
        }
      </tbody>
    </table>
    <p><a routerLink="/cases">返回案件列表</a></p>
  `
})

export class AuditLogComponent {
  private readonly audit = inject(AuditService);

  protected readonly entries = computed(() => [...this.audit.entries()].reverse());
}