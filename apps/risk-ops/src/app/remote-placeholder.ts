import { Component } from '@angular/core';

// 服务端占位：cases/audit 是 remote 路由，试点第一步只在浏览器加载。
// 构建期路由提取和 SSR 时返回这个空壳，避免服务端去拉 remote。
@Component({
  selector: 'app-remote-placeholder',
  template: '<p>加载中…</p>',
})
export class RemotePlaceholder {}
