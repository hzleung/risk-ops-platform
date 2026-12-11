import { isPlatformBrowser } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { inject, Injectable, PLATFORM_ID, signal } from "@angular/core";
import { LoggerService } from "../logger/logger.service";
import { AppConfig, DEFAULT_CONFIG, FeatureFlag, getTitleMinLength, isFeatureEnabled, mergeConfig, RiskLevelKey } from "./app-config.model";

@Injectable({ providedIn: 'root' })
export class ConfigService {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly logger = inject(LoggerService);
  private readonly configState = signal<AppConfig>(DEFAULT_CONFIG);
  private loaded = false;

  readonly config = this.configState.asReadonly();
  load(): void {
    if (this.loaded || !this.isBrowser) {
      return;
    }
    this.loaded = true;
    this.http.get<AppConfig>('/app-config.json').subscribe({
      next: (remote) => {
        this.configState.set(mergeConfig(DEFAULT_CONFIG, remote));
      },
      error: () => {
        this.logger.warn('应用配置加载失败，继续使用默认配置');
      }
    })
  }

  isEnabled(flag: FeatureFlag): boolean {
    return isFeatureEnabled(this.configState(), flag);
  }

  titleMinLength(riskLevel: RiskLevelKey): number {
    return getTitleMinLength(this.configState(), riskLevel);
  }

  setFeatureFlag(flag: FeatureFlag, enabled: boolean): void {
    this.configState.update((config) => ({
      ...config,
      features: { ...config.features, [flag]: enabled }
    }))
  }

  setConfig(config: AppConfig): void {
    this.configState.set(config);
  }
}