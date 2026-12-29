import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { API_URL } from '../../core/env/env';

@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private api = inject(Api);
  private apiOrigin = API_URL.replace(/\/api\/?$/, '');

  d = signal<any>(null);
  agentsList = signal<any[]>([]);

  // ---- agent activity (what every RO did with customers) ----
  readonly periods = [
    { k: 'today', l: 'Today' }, { k: '7', l: 'Last 7 days' }, { k: '30', l: 'Last 30 days' }, { k: 'month', l: 'This month' }
  ];
  period = signal<string>('month');
  summary = signal<any | null>(null);
  summaryError = signal('');
  openAgent = signal<number | null>(null);
  feed = signal<any[]>([]);
  feedLoading = signal(false);

  ngOnInit() {
    this.api.get('dashboard').subscribe(r => this.d.set(r));
    this.api.get<any[]>('agents').subscribe({
      next: a => this.agentsList.set(a),
      error: () => {}
    });
    this.loadSummary();
  }

  agentPhotoUrl(agentId: number): string | null {
    const a = this.agentsList().find(x => x.id === agentId);
    if (!a?.photoUrl) return null;
    return a.photoUrl.startsWith('http') ? a.photoUrl : `${this.apiOrigin}${a.photoUrl}`;
  }

  agentRate(agentId: number): number {
    const a = this.agentsList().find(x => x.id === agentId);
    const raw = String(a?.commissionTerms ?? '');
    const m = raw.match(/\d+(\.\d+)?/);
    return m ? Number(m[0]) : 0;
  }

  totalRoRevenue(d: any): number {
    if (!d?.agents?.length) return 0;
    return d.agents.reduce((sum: number, a: any) => sum + (Number(a.revenue) || 0), 0);
  }

  // ---------- agent activity ----------
  setPeriod(k: string) {
    if (this.period() === k) return;
    this.period.set(k);
    this.openAgent.set(null);
    this.feed.set([]);
    this.loadSummary();
  }

  private range() {
    const fmt = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    const t = new Date();
    const back = (n: number) => { const x = new Date(); x.setDate(x.getDate() - n); return x; };
    switch (this.period()) {
      case 'today': return { from: fmt(t), to: fmt(t) };
      case '7': return { from: fmt(back(6)), to: fmt(t) };
      case '30': return { from: fmt(back(29)), to: fmt(t) };
      default: return { from: fmt(new Date(t.getFullYear(), t.getMonth(), 1)), to: fmt(t) };
    }
  }

  loadSummary() {
    const period = this.period();
    this.summaryError.set('');
    this.api.get<any>('customer-followups/agents-summary', this.range()).subscribe({
      next: r => { if (this.period() === period) this.summary.set(r); },
      error: e => this.summaryError.set(e.error?.message ?? 'Could not load the agent activity.')
    });
  }

  sumOf(agentId: number) {
    return this.summary()?.agents.find((x: any) => x.agentId === agentId) ?? null;
  }

  toggleAgent(agentId: number) {
    if (this.openAgent() === agentId) { this.openAgent.set(null); return; }
    this.openAgent.set(agentId);
    this.feed.set([]);
    this.feedLoading.set(true);
    this.api.get<any>('customer-followups', { agentId, pageSize: 10, ...this.range() }).subscribe({
      next: r => { if (this.openAgent() === agentId) { this.feed.set(r.items); this.feedLoading.set(false); } },
      error: () => { this.feed.set([]); this.feedLoading.set(false); }
    });
  }

  isIdle(s: any) {
    if (!s?.lastActivityAt) return true;
    return this.daysAgo(s.lastActivityAt) >= 3;
  }

  daysAgo(v: string) {
    const a = new Date(v), b = new Date();
    return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() -
                       new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 86400000);
  }

  ago(v?: string | null) {
    if (!v) return '';
    const n = this.daysAgo(v);
    return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
  }

  label(name?: string | null) { return (name ?? '').replace(/([a-z])([A-Z])/g, '$1 $2'); }

  icon(type?: string | null) {
    switch (type) {
      case 'Call': return 'bi-telephone';
      case 'WhatsApp': return 'bi-whatsapp';
      case 'Meeting': return 'bi-people';
      case 'Email': return 'bi-envelope';
      case 'SiteVisit': return 'bi-geo-alt';
      default: return 'bi-chat-dots';
    }
  }

  pct = (v: number, max: number) => max ? Math.round(v * 100 / max) : 0;
  maxAgent = (d: any) => Math.max(1, ...d.agents.map((a: any) => a.totalEnquiries));
  maxTrend = (d: any) => Math.max(1, ...d.enquiryTrend.map((a: any) => a.value));
  inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
  kpis = (d: any) => [
    { l: 'Registered agents', v: d.totalAgents }, { l: 'Total customers', v: d.totalCustomers }, { l: 'New this month', v: d.newThisMonth },
    { l: 'Active customers', v: d.activeCustomers }, { l: 'Active requirements', v: d.activeRequirements },
    { l: "Today's follow-ups", v: d.todayFollowUps }, { l: 'Overdue follow-ups', v: d.overdueFollowUps, bad: d.overdueFollowUps > 0 },
    { l: 'Meetings this month', v: d.meetingsThisMonth }, { l: 'Site visits this month', v: d.siteVisitsThisMonth },
    { l: 'Quotations', v: d.quotations }, { l: 'MOUs signed', v: d.mousSigned }, { l: 'Applications submitted', v: d.applicationsSubmitted },
    { l: 'Plots allotted', v: d.plotsAllotted }, { l: 'Consultancy revenue', v: this.inr(d.revenue) },
    { l: 'RO commission revenue', v: this.inr(this.totalRoRevenue(d)) },
    { l: 'Outstanding', v: this.inr(d.outstanding), bad: d.outstanding > 0 }];
}
