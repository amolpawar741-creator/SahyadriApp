import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { Auth } from '../../core/service/auth';

@Component({
  selector: 'app-customer-followups',
  imports: [ReactiveFormsModule, FormsModule, DatePipe, RouterLink],
  templateUrl: './customer-followups.html',
  styleUrl: './customer-followups.css',
})
export class CustomerFollowups implements OnInit {
  private api = inject(Api);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  auth = inject(Auth);

  // numbers match the C# enums FollowUpType and PipelineStage
  readonly types = [
    { v: 1, l: 'Call' }, { v: 2, l: 'WhatsApp' }, { v: 3, l: 'Meeting' }, { v: 4, l: 'Email' }, { v: 5, l: 'Site visit' }
  ];
  readonly stages = [
    { v: 1, l: 'New enquiry' }, { v: 2, l: 'Contacted' }, { v: 3, l: 'Interested' }, { v: 4, l: 'Requirement confirmed' },
    { v: 5, l: 'Plot identification' }, { v: 6, l: 'Plot shortlisted' }, { v: 7, l: 'Site visit' }, { v: 8, l: 'Quotation submitted' },
    { v: 9, l: 'Negotiation' }, { v: 10, l: 'MOU signed' }, { v: 11, l: 'MILAAP registration' }, { v: 12, l: 'Application submitted' },
    { v: 13, l: 'MIDC processing' }, { v: 14, l: 'Allotted' }, { v: 15, l: 'Completed' }
  ];

  customers = signal<any[]>([]);
  customerCtl = new FormControl<number | null>(null);
  detail = signal<any | null>(null);          // customer + stats + last + timeline
  loading = signal(false);
  saving = signal(false);
  submitted = signal(false);
  error = signal('');
  saved = signal('');

  // recent activity of all customers (shown when no customer is selected)
  activity = signal<any[]>([]);
  actTotal = signal(0);
  actPage = signal(1);
  actLoading = signal(false);
  readonly actSize = 25;
  actPages = computed(() => Math.max(1, Math.ceil(this.actTotal() / this.actSize)));
  actType = '';
  actFrom = '';
  actTo = '';

  f = this.fb.nonNullable.group({
    type: [1, Validators.required],
    followUpDate: [this.nowLocal(), Validators.required],
    summary: ['', [Validators.required, Validators.maxLength(2000)]],
    customerResponse: [''],
    commitment: [''],
    stageAfter: [1],
    nextAction: [''],
    nextFollowUpDate: [''],
    remarks: ['']
  });

  get todayStr() { return this.dateStr(new Date()); }

  ngOnInit() {
    this.api.get<any>('customers', { pageSize: 100 }).subscribe(r => this.customers.set(r.items));

    // /follow-ups?customerId=12 opens that customer; no parameter shows the recent activity
    this.route.queryParamMap.subscribe(p => {
      const id = +(p.get('customerId') ?? 0);
      this.customerCtl.setValue(id || null, { emitEvent: false });
      this.saved.set('');
      this.error.set('');
      if (id) this.loadCustomer(id);
      else { this.detail.set(null); this.loadActivity(1); }
    });
  }

  onPick() {
    const id = this.customerCtl.value;
    this.router.navigate([], { relativeTo: this.route, queryParams: { customerId: id || null }, queryParamsHandling: 'merge' });
  }

  clearCustomer() { this.customerCtl.setValue(null, { emitEvent: false }); this.onPick(); }

  // ---------- one customer ----------
  loadCustomer(id: number) {
    this.loading.set(true);
    this.api.get<any>(`customer-followups/customer/${id}`).subscribe({
      next: d => {
        if (this.customerCtl.value !== id) return;           // late reply
        this.detail.set(d);
        this.loading.set(false);
        if (!this.customers().some(c => c.id === id))
          this.customers.update(l => [{ id, companyName: d.customer.companyName }, ...l]);
        this.resetForm(d.customer.stageId);
      },
      error: e => {
        this.loading.set(false);
        this.detail.set(null);
        this.error.set(e.error?.message ?? 'Could not load this customer.');
      }
    });
  }

  private resetForm(stageId?: number) {
    this.submitted.set(false);
    this.f.reset({
      type: 1, followUpDate: this.nowLocal(), summary: '', customerResponse: '', commitment: '',
      stageAfter: stageId ?? 1, nextAction: '', nextFollowUpDate: '', remarks: ''
    });
  }

  setNext(days: number) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    this.f.patchValue({ nextFollowUpDate: this.dateStr(d) });
  }

  invalid(k: string) {
    const c = this.f.get(k);
    return !!c && c.invalid && (c.touched || this.submitted());
  }

  save() {
    if (this.saving()) return;
    this.submitted.set(true);
    this.saved.set('');
    const customerId = this.customerCtl.value;
    if (!customerId) { this.error.set('Select a customer first.'); return; }
    if (this.f.invalid) { this.f.markAllAsTouched(); this.error.set('Please write what was discussed.'); return; }

    const v = this.f.getRawValue();
    this.saving.set(true);
    this.error.set('');
    this.api.post<any>('customer-followups', {
      customerId,
      followUpDate: v.followUpDate || null,
      type: +v.type,
      summary: v.summary.trim(),
      customerResponse: v.customerResponse.trim() || null,
      commitment: v.commitment.trim() || null,
      stageAfter: +v.stageAfter,
      nextAction: v.nextAction.trim() || null,
      nextFollowUpDate: v.nextFollowUpDate || null,
      remarks: v.remarks.trim() || null
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.set('Follow-up saved.');
        this.loadCustomer(customerId);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e.error?.message ?? 'Could not save the follow-up.');
      }
    });
  }

  // ---------- recent activity ----------
  loadActivity(page = 1) {
    this.actLoading.set(true);
    const params: Record<string, any> = { page, pageSize: this.actSize };
    if (this.actType) params['type'] = this.actType;
    if (this.actFrom) params['from'] = this.actFrom;
    if (this.actTo) params['to'] = this.actTo;
    this.api.get<any>('customer-followups', params).subscribe({
      next: r => {
        this.activity.set(r.items);
        this.actTotal.set(r.total);
        this.actPage.set(r.page);
        this.actLoading.set(false);
      },
      error: () => { this.actLoading.set(false); this.activity.set([]); }
    });
  }

  openCustomer(id: number) {
    this.router.navigate([], { relativeTo: this.route, queryParams: { customerId: id }, queryParamsHandling: 'merge' });
  }

  // ---------- helpers ----------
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

  private nowLocal() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);          // yyyy-MM-ddTHH:mm in the user's own time
  }

  private dateStr(d: Date) {
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }
}