import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Api } from '../../core/service/api';

interface SyncStatus {
  running: boolean; failed: boolean; startedAt?: string | null; finishedAt?: string | null;
  inserted: number; updated: number; pagesRead: number; message: string;
}
interface AreaRow { regionalOffice: string; district: string; industrialArea: string; plots: number; withGis: number; }
interface Summary { total: number; withGis: number; lastSyncedAt?: string | null; areas: AreaRow[]; }

@Component({
  selector: 'app-midc-sync',
  imports: [DatePipe, DecimalPipe, FormsModule],
  templateUrl: './midc-sync.html',
  styleUrl: './midc-sync.css',
})
export class MidcSync {
 private api = inject(Api);
  private timer: any = null;

  status = signal<SyncStatus | null>(null);
  summary = signal<Summary | null>(null);
  starting = signal(false);
  error = signal('');
  q = signal('');

  page = signal(1);
  pageSize = signal(10);
  readonly sizes = [10, 25, 50];

  filtered = computed(() => {
    const t = this.q().trim().toLowerCase();
    const list = this.summary()?.areas ?? [];
    return t ? list.filter(a => [a.industrialArea, a.district, a.regionalOffice].some(v => (v ?? '').toLowerCase().includes(t))) : list;
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize())));
  current = computed(() => Math.min(this.page(), this.totalPages()));
  paged = computed(() => this.filtered().slice((this.current() - 1) * this.pageSize(), this.current() * this.pageSize()));
  from = computed(() => (this.current() - 1) * this.pageSize() + 1);
  to = computed(() => Math.min(this.current() * this.pageSize(), this.filtered().length));

  // page numbers with "…" (0) gaps, e.g. 1 … 4 5 6 … 36
  pageNumbers = computed(() => {
    const total = this.totalPages(), cur = this.current();
    const keep = [...new Set([1, total, cur - 1, cur, cur + 1])].filter(p => p >= 1 && p <= total).sort((a, b) => a - b);
    const out: number[] = [];
    keep.forEach((p, i) => { if (i && p - keep[i - 1] > 1) out.push(0); out.push(p); });
    return out;
  });

  onSearch(v: string) { this.q.set(v); this.page.set(1); }
  setPageSize(n: number) { this.pageSize.set(+n); this.page.set(1); }
  go(p: number) { if (p >= 1 && p <= this.totalPages()) this.page.set(p); }

  ngOnInit() {
    this.loadSummary();
    this.poll();   // picks up a sync that is already running
  }

  ngOnDestroy() { clearTimeout(this.timer); }

  // the server stores UTC without a "Z"
  utc(s: string) { return /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z'; }

  loadSummary() {
    this.api.get<Summary>('midc/summary').subscribe({
      next: s => this.summary.set(s),
      error: e => this.error.set(`Could not load the area list (error ${e.status || 'network'}). ${e.error?.message ?? e.error?.title ?? ''}`)
    });
  }

  start(path: string) {
    this.error.set(''); this.starting.set(true);
    this.api.post<SyncStatus>(path, {}).subscribe({
      next: s => { this.starting.set(false); this.status.set(s); this.poll(); },
      error: e => {
        this.starting.set(false);
        this.error.set(e.error?.message ?? 'Could not start the sync.');
        if (e.status === 409) this.poll();
      }
    });
  }

  private poll() {
    clearTimeout(this.timer);
    this.api.get<SyncStatus>('midc/sync/status').subscribe({
      next: s => {
        this.status.set(s);
        if (s.running) this.timer = setTimeout(() => this.poll(), 2000);
        else this.loadSummary();
      },
      error: () => this.error.set('Could not read the sync status.')
    });
  }
}
