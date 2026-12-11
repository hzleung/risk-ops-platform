import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService, Role } from '@risk-ops/core';
import { HasPermissionDirective } from '@risk-ops/shared-ui';
import { ConfigService } from '@risk-ops/core';
import { FeatureFlagDirective } from '@risk-ops/shared-ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, HasPermissionDirective, FeatureFlagDirective],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {

  private readonly config = inject(ConfigService);

  constructor() {
    this.config.load();
  }
  protected readonly title = signal('Risk Ops Platform');
  protected readonly auth = inject(AuthService);

  protected onRoleChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as Role;
    this.auth.setRole(value);
  }
}
