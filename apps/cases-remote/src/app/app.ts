import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

// remote 独立运行时的极简外壳：真正的顶栏在 host，
// 这里只留一个路由出口，方便单独开发 cases 域。
@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  template: '<router-outlet />',
})
export class App {}
