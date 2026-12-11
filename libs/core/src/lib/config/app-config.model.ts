export type RiskLevelKey = 'high' | 'medium' | 'low';

export type FeatureFlag = 'caseCreate' | 'auditLog';

export interface AppConfig {
  features: Record<FeatureFlag, boolean>;
  validation: {
    titleMinLength: Record<RiskLevelKey, number>;
  };
}

export type AppConfigPatch = {
  features?: Partial<Record<FeatureFlag, boolean>>;
  validation?: {
    titleMinLength?: Record<RiskLevelKey, number>;
  };
}

export const DEFAULT_CONFIG: AppConfig = {
  features: {
    caseCreate: true,
    auditLog: true
  },
  validation: {
    titleMinLength: { high: 8, medium: 4, low: 4 }
  },
};

export function getTitleMinLength(config: AppConfig, riskLevel: RiskLevelKey): number {
  return config.validation.titleMinLength[riskLevel];
}

export function isFeatureEnabled(config: AppConfig, flag: FeatureFlag): boolean {
  return config.features[flag];
}

export function mergeConfig(base: AppConfig, patch: AppConfigPatch): AppConfig {
  return {
    features: { ...base.features, ...(patch.features ?? {}) },
    validation: {
      titleMinLength: {
        ...base.validation.titleMinLength,
        ...(patch.validation?.titleMinLength ?? {})
      }
    }
  }
}