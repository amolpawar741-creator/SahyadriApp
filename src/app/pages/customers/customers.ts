import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { Agent, label, Paged, STAGES } from '../../core/models';

@Component({
  selector: 'app-customers',
  imports: [FormsModule, RouterLink, DatePipe],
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
  error = signal<string | null>(null);

  ngOnInit() {
    // all agents (not only active) so customers of deactivated agents can still be filtered
    this.api.get<Agent[]>('agents').subscribe({
      next: a => this.agents.set(a),
      error: e => console.error('Failed to load agents', e),
    });
    this.load(1);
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

  export() {
    this.api.download('customers/export', 'customers.xlsx', this.buildParams());
  }
}