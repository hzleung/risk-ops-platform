import { Directive, effect, inject, input, OnInit, TemplateRef, ViewContainerRef } from "@angular/core";
import { AuthService, Permission } from '@risk-ops/core';

@Directive({
  selector: '[appHasPermission]',
  standalone: true
})
export class HasPermissionDirective implements OnInit {
  readonly permission = input.required<Permission>({
    alias: 'appHasPermission'
  });

  private readonly auth = inject(AuthService);
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private hasView = false;

  constructor() {
    effect(() => {
      this.updateView();
    })
  }

  ngOnInit(): void {
    this.updateView();
  }

  private updateView(): void {
    const allowed = this.auth.can(this.permission());
    if (allowed && !this.hasView) {
      this.viewContainer.createEmbeddedView(this.templateRef);
      this.hasView = true;
    } else if (!allowed && this.hasView) {
      this.viewContainer.clear();
      this.hasView = false;
    }
  }
}