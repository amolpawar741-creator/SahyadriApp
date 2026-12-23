import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { Auth } from '../../core/service/auth';

type Scope = 'due' | 'upcoming' | 'new';

// Drop <app-my-followups /> into the RO dashboard. It shows today's and overdue follow-ups, and for every
// customer what happened last time: last meeting, last commitment and the next action.
@Component({
  selector: 'app-my-followups',
  imports: [DatePipe, RouterLink],
  templateUrl: './my-followups.html',
  styleUrl: './my-followups.css',
})
export class MyFollowups implements OnInit {
  private api = inject(Api);
  auth = inject(Auth);

  scope = signal<Scope>('due');
  counts = signal<{ overdue: number; dueToday: number; upcoming: number; notContacted: number }>(
    { overdue: 0, dueToday: 0, upcoming: 0, notContacted: 0 });
  items = signal<any[]>([]);
  loading = signal(false);
  error = signal('');

  ngOnInit() { this.load(); }

  setScope(s: Scope) {
    if (this.scope() === s) return;
    this.scope.set(s);
    this.load();
  }

  load() {
    const scope = this.scope();
    this.loading.set(true);
    this.error.set('');
    this.api.get<any>('customer-followups/due', { scope }).subscribe({
      next: r => {
        if (this.scope() !== scope) return;           // late reply
        this.counts.set(r.counts);
        this.items.set(r.items);
        this.loading.set(false);
      },
      error: e => {
        this.loading.set(false);
        this.error.set(e.error?.message ?? 'Could not load the follow-ups.');
      }
    });
  }

  label(name?: string | null) { return (name ?? '').replace(/([a-z])([A-Z])/g, '$1 $2'); }

  telLink(m?: string) { return 'tel:' + (m ?? '').replace(/\D/g, ''); }

  // 10-digit Indian mobile -> WhatsApp chat link
  waLink(m?: string) {
    const d = (m ?? '').replace(/\D/g, '');
    return 'https://wa.me/' + (d.length === 10 ? '91' + d : d);
  }

  // "today", "yesterday", "5 days ago" (calendar days, in the user's own time)
  ago(s?: string | null) {
    if (!s) return '';
    const a = new Date(s); const b = new Date();
    const days = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() -
                             new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 86400000);
    return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  }
}