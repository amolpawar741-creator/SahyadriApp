import { Component } from '@angular/core';
import { MyFollowups } from '../my-followups/my-followups';

// The RO's home screen: today's follow-ups, what was committed and when they last met each customer
@Component({
  selector: 'app-my-day',
  imports: [MyFollowups],
  template: `
    <div class="container-fluid py-3">
      <h1 class="h4 mb-3">My day</h1>
      <app-my-followups />
    </div>
  `,
})
export class MyDay {}