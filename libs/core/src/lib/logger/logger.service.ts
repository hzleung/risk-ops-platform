import { Injectable } from "@angular/core";

@Injectable({ providedIn: 'root' })
export class LoggerService {
  info(message: string, ...args: unknown[]): void {
    this.log('info', message, ...args);
  }
  warn(message: string, ...args: unknown[]): void {
    this.log('warn', message, ...args);
  }
  error(message: string, ...args: unknown[]): void {
    this.log('error', message, ...args);
  }

  private log(level: 'info' | 'warn' | 'error', message: string, ...args: unknown[]): void {
    // Implementation for logging messages
    const prefix = `[RiskOps]`
    if (level === 'info') {
      console.info(`${prefix} ${message}`, ...args);
    } else if (level === 'warn') {
      console.warn(`${prefix} ${message}`, ...args);
    } else {
      console.error(`${prefix} ${message}`, ...args);
    }
  }
}