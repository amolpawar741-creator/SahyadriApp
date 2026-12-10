import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { Agent,label,Paged,STAGES } from '../../core/models';

@Component({
  selector: 'app-customers',
  imports: [FormsModule, RouterLink, DatePipe],
  templateUrl: './customers.html',
  styleUrl: './customers.css',
})
export class Customers implements OnInit {
private api = inject(Api);
  stages = STAGES; label = label;
  search = ''; stage = ''; agentId = '';
  data = signal<Paged<any> | null>(null);
  agents = signal<Agent[]>([]);

  ngOnInit() {
    // 1) load agents for the dropdown, 2) load customers (no agent filter yet)
    this.api.get<Agent[]>('agents', { activeOnly: true })
      .subscribe(a => this.agents.set(a));
    this.load(1);
  }

  /** Only sends filters that have a value, so "All" doesn't send empty params. */
  q = () => {
    const params: Record<string, any> = {};
    if (this.search.trim()) params['search'] = this.search.trim();
    if (this.stage)         params['stage'] = this.stage;
    if (this.agentId)       params['agentId'] = this.agentId;   // selected agent's id -> customers API
    return params;
  };

  load(page: number) {
    this.api.get<Paged<any>>('customers', { ...this.q(), page })
      .subscribe(r => this.data.set(r));
  }
 
  onAgentChange(id: string) {
    this.agentId = id;
    this.load(1);   // filter changed -> back to first page
  }

  onStageChange(stage: string) {
    this.stage = stage;
    this.load(1);
  }

  clearFilters() {
    this.search = ''; this.stage = ''; this.agentId = '';
    this.load(1);
  }

  export() { this.api.download('customers/export', 'customers.xlsx', this.q()); }
}
