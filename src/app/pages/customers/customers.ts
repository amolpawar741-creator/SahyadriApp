import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { Agent, label, Paged, STAGES } from '../../core/models';
import { TPipe } from '../../core/pipes/t-pipe';

interface StageColor { bg: string; fg: string; }

// pipeline order, used when the API sends the stage as a number (1 = NewEnquiry)
const STAGE_ORDER = ['NewEnquiry', 'Contacted', 'Interested', 'RequirementConfirmed',
  'PlotIdentification', 'PlotShortlisted', 'SiteVisit', 'QuotationSubmitted', 'Negotiation',
  'MouSigned', 'MillapRegistration', 'ApplicationSubmitted', 'MidcProcessing', 'Allotted', 'Completed'];

const STAGE_COLORS: Record<string, StageColor> = {
  NewEnquiry:           { bg: '#6c757d', fg: '#fff' },   // grey
  Contacted:            { bg: '#0dcaf0', fg: '#000' },   // sky
  Interested:           { bg: '#0d6efd', fg: '#fff' },   // blue
  RequirementConfirmed: { bg: '#6610f2', fg: '#fff' },   // indigo
  PlotIdentification:   { bg: '#6f42c1', fg: '#fff' },   // purple
  PlotShortlisted:      { bg: '#d63384', fg: '#fff' },   // pink
  SiteVisit:            { bg: '#fd7e14', fg: '#fff' },   // orange
  QuotationSubmitted:   { bg: '#ffc107', fg: '#000' },   // amber
  Negotiation:          { bg: '#e0a800', fg: '#000' },   // dark amber
  MouSigned:            { bg: '#20c997', fg: '#000' },   // teal
  MillapRegistration:   { bg: '#17a2b8', fg: '#fff' },   // cyan
  ApplicationSubmitted: { bg: '#0b7285', fg: '#fff' },   // deep teal
  MidcProcessing:       { bg: '#5cb85c', fg: '#fff' },   // light green
  Allotted:             { bg: '#2e9e4f', fg: '#fff' },   // green
  Completed:            { bg: '#146c43', fg: '#fff' }    // dark green
};
const LOST_COLOR: StageColor = { bg: '#dc3545', fg: '#fff' };      // red
const DEFAULT_COLOR: StageColor = { bg: '#6c757d', fg: '#fff' };

@Component({
  selector: 'app-customers',
  imports: [TPipe, FormsModule, RouterLink, DatePipe],
  templateUrl: './customers.html',
  styleUrl: './customers.css',
})
export class Customers implements OnInit {
  private api = inject(Api);

  stages = STAGES;
  label = label;

  search = '';
  stage = '';
  agentId: number | null = null;

  data = signal<Paged<any> | null>(null);
  agents = signal<Agent[]>([]);
  loading = signal(false);
  deletingId = signal<number | null>(null);
  error = signal<string | null>(null);

  ngOnInit() {
    // all agents (not only active) so customers of deactivated agents can still be filtered
    this.api.get<Agent[]>('agents').subscribe({
      next: a => this.agents.set(a),
      error: e => console.error('Failed to load agents', e),
    });
    this.load(1);
  }

  /** Badge colours: red when lost, otherwise by stage (works for numeric or text stage values). */
  stageStyle(c: any): StageColor {
    if (c?.isLost) return LOST_COLOR;
    const raw = c?.stage;
    const name = typeof raw === 'number' || /^\d+$/.test(String(raw))
      ? STAGE_ORDER[+raw - 1]
      : String(raw);
    return STAGE_COLORS[name] ?? DEFAULT_COLOR;
  }

  /** Only sends filters that have a value, so "All" doesn't send empty params. */
  buildParams(): Record<string, any> {
    const params: Record<string, any> = {};
    if (this.search.trim()) params['search'] = this.search.trim();
    if (this.stage) params['stage'] = this.stage;
    if (this.agentId !== null && this.agentId !== undefined) params['agentId'] = this.agentId;
    return params;
  }

  load(page: number = 1) {
    this.loading.set(true);
    this.error.set(null);

    this.api.get<Paged<any>>('customers', { ...this.buildParams(), page }).subscribe({
      next: r => {
        this.data.set(r);
        this.loading.set(false);
      },
      error: e => {
        console.error('Failed to load customers', e);
        this.error.set(e?.error?.message ?? `Failed to load customers (${e?.status ?? 'network error'})`);
        this.loading.set(false);
      },
    });
  }

  onAgentChange(id: number | null) {
    this.agentId = id;
    this.load(1); // filter changed -> back to first page
  }

  onStageChange(stage: string) {
    this.stage = stage ?? '';
    this.load(1);
  }

  clearFilters() {
    this.search = '';
    this.stage = '';
    this.agentId = null;
    this.load(1);
  }

  deleteCustomer(c: any) {
  if (this.deletingId()) return;
  if (!confirm(`Delete customer "${c.companyName}" (${c.customerCode})? It will be removed from the list.`)) return;

  this.deletingId.set(c.id);
  this.api.delete(`customers/${c.id}`).subscribe({
    next: () => {
      this.deletingId.set(null);
      const d = this.data();
      // if that was the last row of the page, go back one page
      const page = d && d.items.length === 1 && d.page > 1 ? d.page - 1 : (d?.page ?? 1);
      this.load(page);
    },
    error: e => {
      this.deletingId.set(null);
      this.error.set(e?.error?.message ?? 'Could not delete the customer.');
    },
  });
}
  export() {
    this.api.download('customers/export', 'customers.xlsx', this.buildParams());
  }
}