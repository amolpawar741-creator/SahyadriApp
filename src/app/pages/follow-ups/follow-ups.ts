import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';

@Component({
  selector: 'app-follow-ups',
  imports: [RouterLink, DatePipe],
  templateUrl: './follow-ups.html',
  styleUrl: './follow-ups.css',
})
export class FollowUps {
private api = inject(Api);
  tabs = [{ k: 'today', l: 'Today' }, { k: 'overdue', l: 'Overdue' }, { k: 'upcoming', l: 'Upcoming' }, { k: 'no-next', l: 'No next date' }, { k: 'stale', l: 'Not contacted (7 days)' }];
  kind = signal('today'); rows = signal<any[]>([]); daily = signal<any>(null);
  ngOnInit() { this.api.get('followups/daily-report').subscribe(d => this.daily.set(d)); this.open('today'); }
  open(k: string) { this.kind.set(k); this.api.get<any[]>(`followups/worklist/${k}`, { days: 7 }).subscribe(r => this.rows.set(r)); }
}
