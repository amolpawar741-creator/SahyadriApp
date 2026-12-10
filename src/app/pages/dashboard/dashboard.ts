import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Api } from '../../core/service/api';


@Component({
  selector: 'app-dashboard',
  imports: [CurrencyPipe],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
 private api = inject(Api); d = signal<any>(null);
  ngOnInit() { this.api.get('dashboard').subscribe(r => this.d.set(r)); }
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
    { l: 'Outstanding', v: this.inr(d.outstanding), bad: d.outstanding > 0 }];
}
