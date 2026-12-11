import { Directive, effect, inject, input, OnInit, TemplateRef, ViewContainerRef } from "@angular/core";
import { ConfigService, FeatureFlag } from "@risk-ops/core";

@Directive({
  selector: '[appFeatureFlag]',
  standalone: true
})
export class FeatureFlagDirective implements OnInit {
  readonly flag = input.required<FeatureFlag>({
    alias: 'appFeatureFlag'
  })

  private readonly config = inject(ConfigService);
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
    const enabled = this.config.isEnabled(this.flag());
    if (enabled && !this.hasView) {
      this.viewContainer.createEmbeddedView(this.templateRef);
      this.hasView = true;
    } else if (!enabled && this.hasView) {
      this.viewContainer.clear();
      this.hasView = false;
    }
  }

}