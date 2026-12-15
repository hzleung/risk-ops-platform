import { Component } from "@angular/core";

@Component({
  selector: 'app-remote-unavailable',
  template: `
  <h2>案件模块暂时不可用</h2>
  <p role="alert">
    案件服务(remote)加载失败，可能是服务未启动或正在部署。
    工作台不受影响，可以稍后重试。
  </p>
  <button (click)="retry()">重新加载</button>
  `
})
export class RemoteUnavailable {
  protected retry(): void {
    window.location.reload();
  }
}