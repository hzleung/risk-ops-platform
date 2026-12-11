import playwright from 'eslint-plugin-playwright';
import baseConfig from '../../eslint.config.mjs';

export default [
  playwright.configs['flat/recommended'],
  ...baseConfig,
  {
    files: ['**/*.ts', '**/*.js'],
    // Override or add rules here
    rules: {
      // waitForApp 用 networkidle 等懒加载 chunk 下完、水合完成：
      // zoneless 下 getAllAngularTestabilities 不存在，
      // 这是本项目等应用就绪的既定做法，见 risk-ops.spec.ts 注释。
      'playwright/no-networkidle': 'off',
    },
  },
];
