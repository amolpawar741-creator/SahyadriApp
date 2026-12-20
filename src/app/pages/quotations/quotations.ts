import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../../core/service/api';

interface ChannelResult { sent: boolean; error?: string | null; }
interface SendResponse { link: string; expiresAt: string; email?: ChannelResult | null; sms?: ChannelResult | null; }

@Component({
  selector: 'app-quotations',
  imports: [ReactiveFormsModule, FormsModule, DecimalPipe],
  templateUrl: './quotations.html',
  styleUrl: './quotations.css',
})
export class Quotations implements OnInit {
  private api = inject(Api);
  private fb = inject(FormBuilder);

  customers = signal<any[]>([]);
  plots = signal<any[]>([]);
  plotNote = signal('');
  customerInfo = signal<any | null>(null);   // summary of the selected customer (from the customer screen)

  private static readonly DEFAULT_SCHEDULE = [
    { milestone: 'MOU Signing / Work Commencement', percent: 5 },
    { milestone: 'Application / Documentation / Processing Stage', percent: 5 },
    { milestone: 'LAC / Offer Stage', percent: 50 },
    { milestone: 'Allotment / Compliance Stage', percent: 25 },
    { milestone: 'Final Coordination / Possession Support', percent: 15 }
  ];
  schedule = signal<{ milestone: string; percent: number }[]>(Quotations.DEFAULT_SCHEDULE.map(r => ({ ...r })));
  scheduleTotal = computed(() => Math.round(this.schedule().reduce((s, r) => s + (+r.percent || 0), 0) * 100) / 100);
  scheduleOk = computed(() => this.schedule().length > 0 && this.scheduleTotal() === 100 && this.schedule().every(r => r.milestone.trim()));

  setRow(i: number, field: 'milestone' | 'percent', value: any) {
    this.schedule.update(rows => rows.map((r, k) => k === i ? { ...r, [field]: field === 'percent' ? +value : value } : r));
  }
  addRow() { this.schedule.update(rows => [...rows, { milestone: '', percent: 0 }]); }
  removeRow(i: number) { this.schedule.update(rows => rows.filter((_, k) => k !== i)); }

  rows = signal<any[]>([]);
  error = signal('');
  saving = signal(false);
  deletingId = signal<number | null>(null);
  editingId = signal<number | null>(null);   // set while an existing quotation is being edited
  editingNo = signal('');

  // Only one active quotation is allowed per customer.
  // True when a customer is selected, we are creating (not editing), and that customer already has a quotation.
  // (rows() holds only the selected customer's quotations while a customer is selected.)
  get blockedByExisting(): boolean {
    return !this.editingId() && !!this.f.controls.customerId.value && this.rows().length > 0;
  }

  get existingQuotation(): any | null {
    return this.blockedByExisting ? this.rows()[0] : null;
  }

  sendFor = signal<any | null>(null);
  sending = signal(false);
  sendResult = signal<SendResponse | null>(null);
  sendError = signal('');
  viaEmail = true;
  viaSms = false;            // turn on once SMS is set up on the server
  readonly validDays = 7;

  // ---- payments pop-up: history of the quotation + a form to add one ----
  payFor = signal<any | null>(null);
  payMode = signal<'history' | 'add'>('history');   // history: from the Outstanding amount, add: from "Add payment"
  history = signal<any[]>([]);
  historyLoading = signal(false);
  paySaving = signal(false);
  payError = signal('');
  readonly modes = ['UPI', 'Cash', 'NEFT', 'Cheque', 'Bank transfer'];
  payForm = this.fb.group({
    paymentDate: [new Date().toISOString().slice(0, 10), Validators.required],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    mode: ['UPI', Validators.required],
    reference: ['']
  });

  private readonly defaults = {
    customerId: null as number | null, plotId: null as number | null, areaSqm: 0,
    midcRate: 0, consultancyRate: 0, advanceAmount: 0, validUntil: '', paymentTerms: ''
  };

  // plotId holds a MidcPlotRecords id (it is sent to the API as midcPlotRecordId)
  f = this.fb.group({
    customerId: [this.defaults.customerId, Validators.required],
    plotId: [this.defaults.plotId],
    areaSqm: [this.defaults.areaSqm, Validators.min(1)],
    midcRate: [this.defaults.midcRate],
    consultancyRate: [this.defaults.consultancyRate],
    advanceAmount: [this.defaults.advanceAmount],
    validUntil: [this.defaults.validUntil],
    paymentTerms: [this.defaults.paymentTerms]
  });

  ngOnInit() {
    this.api.get<any>('customers', { pageSize: 100 }).subscribe(r => this.customers.set(r.items));
    this.load();
  }

  // only the selected customer's quotations, or all when none is selected
  load() {
    const customerId = this.f.controls.customerId.value;
    this.api.get<any[]>('quotations', customerId ? { customerId } : {}).subscribe(r => {
      if (this.f.controls.customerId.value !== customerId) return;
      this.rows.set(r);
      // keep the open payments pop-up showing the latest totals
      const open = this.payFor();
      if (open) { const fresh = r.find(x => x.id === open.id); if (fresh) this.payFor.set(fresh); }
    });
  }

  // prefill everything the customer screen saved; every field stays editable
  onCustomer() {
    const customerId = this.f.controls.customerId.value;
    this.f.patchValue({ plotId: null, areaSqm: 0, midcRate: 0, consultancyRate: 0, advanceAmount: 0, validUntil: '', paymentTerms: '' });
    this.plots.set([]); this.plotNote.set(''); this.error.set(''); this.rows.set([]);
    this.customerInfo.set(null);
    this.schedule.set(Quotations.DEFAULT_SCHEDULE.map(r => ({ ...r })));
    this.load();
    if (!customerId) return;

    this.api.get<any>(`quotations/customer-defaults/${customerId}`).subscribe({
      next: d => {
        if (this.f.controls.customerId.value !== customerId) return; // late reply
        this.customerInfo.set(d);

        this.plots.set(d.plot ? [d.plot] : []);
        if (!d.plot) this.plotNote.set('No plot is linked to this customer.');

        this.f.patchValue({
          plotId: d.plot?.id ?? null,
          areaSqm: d.areaSqm ?? 0,
          midcRate: d.midcRate ?? 0,
          consultancyRate: d.consultancyRate ?? 0
        });

        if (d.paymentSchedule) {
          try {
            const rows = JSON.parse(d.paymentSchedule).map((r: any) =>
              ({ milestone: r.Milestone ?? r.milestone, percent: +(r.Percent ?? r.percent) }));
            if (rows.length) this.schedule.set(rows);
          } catch { /* keep the default schedule */ }
        }
      },
      error: () => this.plotNote.set('Could not load this customer\u2019s details.')
    });
  }

  // when another plot is picked: fill what that plot has, never wipe what is typed
  fillFromPlot() {
    const p = this.plots().find(x => x.id === this.f.value.plotId);
    if (!p) return;
    this.f.patchValue({
      areaSqm: p.areaSqm ?? this.f.value.areaSqm,
      midcRate: p.ratePerSqm ?? this.f.value.midcRate
    });
  }

  // mirrors the server-side formulas (server is the source of truth)
  calc() {
    const v = this.f.getRawValue();
    const area = +(v.areaSqm ?? 0);
    const fee = area * +(v.consultancyRate ?? 0);
    const plot = area * +(v.midcRate ?? 0);
    return { plot, fee, commercial: plot + fee, balance: fee - +(v.advanceAmount ?? 0) };
  }

  // used by both "Create quotation" and "Update quotation"
  create() {
    if (this.f.invalid || this.saving() || !this.scheduleOk()) return;

    // one quotation per customer: the existing one has to be edited instead
    if (this.blockedByExisting) {
      this.error.set('This customer already has a quotation. Please edit it instead.');
      return;
    }

    const v = this.f.getRawValue();
    const editId = this.editingId();
    this.saving.set(true);
    const body = {
      ...v,
      plotId: null,                          // old Plots table, not used any more
      midcPlotRecordId: v.plotId,            // the id the API validates and saves
      validUntil: v.validUntil || null,
      paymentSchedule: JSON.stringify(this.schedule())
    };

    const done = () => {
      this.saving.set(false);
      this.error.set('');
      this.resetForm();
      this.load();
    };
    const fail = (e: any) => {
      this.saving.set(false);
      this.error.set(e.error?.message ?? (editId ? 'Could not update the quotation.' : 'Could not create quotation.'));
      // a 409 means the customer already has a quotation (e.g. created in another tab): refresh so the notice shows
      if (e.status === 409) this.load();
    };

    if (editId) {
      this.api.put(`quotations/${editId}`, body).subscribe({ next: () => done(), error: fail });
    } else {
      this.api.post<any>('quotations', body).subscribe({
        next: q => { done(); this.downloadMou(v.customerId!, q?.id); },
        error: fail
      });
    }
  }

  // ---------- edit an existing quotation in the same form ----------
  startEdit(q: any) {
    this.api.get<any>(`quotations/${q.id}`).subscribe({
      next: d => {
        this.editingId.set(d.id);
        this.editingNo.set(d.quotationNo);
        this.error.set('');

        // the customer cannot be changed on an existing quotation
        this.f.controls.customerId.setValue(d.customerId);
        this.f.controls.customerId.disable();
        this.customerInfo.set({ ...d.customer, plot: d.plot });
        this.plots.set(d.plot ? [d.plot] : []);
        this.plotNote.set('');

        this.f.patchValue({
          plotId: d.midcPlotRecordId ?? null,
          areaSqm: d.areaSqm,
          midcRate: d.midcRate,
          consultancyRate: d.consultancyRate,
          advanceAmount: d.advanceAmount,
          validUntil: d.validUntil ? String(d.validUntil).slice(0, 10) : '',
          paymentTerms: d.paymentTerms ?? ''
        });

        let rows = Quotations.DEFAULT_SCHEDULE.map(r => ({ ...r }));
        if (d.paymentSchedule) {
          try {
            const parsed = JSON.parse(d.paymentSchedule).map((r: any) =>
              ({ milestone: r.Milestone ?? r.milestone, percent: +(r.Percent ?? r.percent) }));
            if (parsed.length) rows = parsed;
          } catch { /* keep the default schedule */ }
        }
        this.schedule.set(rows);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: (e: any) => alert(e.error?.message ?? 'Could not load the quotation.')
    });
  }

  cancelEdit() { if (!this.saving()) this.resetForm(); }

  private resetForm() {
    this.editingId.set(null);
    this.editingNo.set('');
    this.f.controls.customerId.enable();
    this.f.reset(this.defaults);
    this.customerInfo.set(null);
    this.plots.set([]); this.plotNote.set('');
    this.schedule.set(Quotations.DEFAULT_SCHEDULE.map(r => ({ ...r })));
  }

  deleteQuotation(q: any) {
    if (this.deletingId()) return;
    if (!confirm(`Are you sure you want to delete quotation "${q.quotationNo}" for ${q.customer}?`)) {
      return;
    }

    this.deletingId.set(q.id);
    this.api.delete(`quotations/${q.id}`).subscribe({
      next: () => {
        this.deletingId.set(null);
        if (this.sendFor()?.id === q.id) this.sendFor.set(null);
        if (this.payFor()?.id === q.id) this.payFor.set(null);
        if (this.editingId() === q.id) this.resetForm();
        this.load();   // reloads the list; if this customer is selected, the "already has a quotation" notice clears
      },
      error: (e: any) => {
        this.deletingId.set(null);
        alert(e.error?.message ?? 'Could not delete quotation.');
      }
    });
  }

  custOf(q: any) { return this.customers().find(c => c.id === q.customerId); }

  openSend(q: any) {
    this.sendFor.set(q);
    this.sendResult.set(null);
    this.sendError.set('');
    const c = this.custOf(q);
    this.viaEmail = c ? !!c.email : true;
  }

  closeSend() { if (!this.sending()) this.sendFor.set(null); }

  send(q: any) {
    if (this.sending() || (!this.viaEmail && !this.viaSms)) return;
    this.sending.set(true); this.sendError.set(''); this.sendResult.set(null);
    this.api.post<SendResponse>(`customers/${q.customerId}/send-mou`,
      { quotationId: q.id, email: this.viaEmail, sms: this.viaSms, validDays: this.validDays }).subscribe({
      next: r => { this.sending.set(false); this.sendResult.set(r); },
      error: (e: any) => { this.sending.set(false); this.sendError.set(e.error?.message ?? 'Could not send. Please try again.'); }
    });
  }

  downloadMou(customerId: number, quotationId?: number, fromClick = false) {
    if (!customerId) return;
    const cust = this.customers().find(c => c.id === customerId);
    const name = (cust?.companyName || cust?.contactPerson || 'Customer').replace(/[^\w\- ]/g, '').trim().replace(/\s+/g, '_');
    this.openPdf(`whatsapp/download-customer-mou/${customerId}`, `MOU_${name}.pdf`, fromClick, { quotationId });
  }

  pdf(q: any) { this.openPdf(`quotations/${q.id}/pdf`, `${q.quotationNo}.pdf`, true); }

  // opens the PDF in a new tab; falls back to a download link if the popup is blocked
  private openPdf(path: string, filename: string, fromClick = false, params?: Record<string, any>) {
    const tab = fromClick ? window.open('', '_blank') : null;
    if (tab) tab.document.write('<p style="font-family:sans-serif">Preparing PDF…</p>');
    this.api.blob(path, params).subscribe({
      next: blob => {
        if (blob.type && !blob.type.includes('pdf')) {
          tab?.close();
          blob.text().then(t => alert('Server did not return a PDF:\n' + t.slice(0, 300)));
          return;
        }
        const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        if (tab) {
          tab.location.href = url;
        } else if (!window.open(url, '_blank')) {
          const a = document.createElement('a');
          a.href = url; a.download = filename;
          document.body.appendChild(a); a.click(); a.remove();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: async (e: any) => {
        tab?.close();
        const msg = e.error instanceof Blob ? await e.error.text() : (e.message ?? 'Unknown error');
        alert('Could not get the PDF: ' + msg.slice(0, 300));
      }
    });
  }

  // ---------- payments pop-up ----------
  openPay(q: any, mode: 'history' | 'add') {
    this.payMode.set(mode);
    this.payFor.set(q);
    this.payError.set('');
    this.payForm.reset({ paymentDate: new Date().toISOString().slice(0, 10), amount: null, mode: 'UPI', reference: '' });
    if (mode === 'history') this.loadHistory(q.id);
    else this.history.set([]);
  }

  closePay() { if (!this.paySaving()) this.payFor.set(null); }

  private loadHistory(quotationId: number) {
    this.historyLoading.set(true);
    this.api.get<any[]>(`quotations/${quotationId}/payments`).subscribe({
      next: h => { this.history.set(h); this.historyLoading.set(false); },
      error: () => {
        this.history.set([]); this.historyLoading.set(false);
        this.payError.set('Could not load the payment history.');
      }
    });
  }

  payFull() {
    const q = this.payFor();
    if (q) this.payForm.patchValue({ amount: Math.round(q.outstanding * 100) / 100 });
  }

  savePayment() {
    const q = this.payFor();
    if (!q || this.paySaving()) return;
    if (this.payForm.invalid) { this.payForm.markAllAsTouched(); return; }

    const v = this.payForm.getRawValue();
    const amount = +(v.amount ?? 0);
    const outstanding = Math.round(q.outstanding * 100) / 100;
    if (amount > outstanding) {
      this.payError.set(`The amount cannot be more than the outstanding ₹${outstanding.toLocaleString('en-IN')}.`);
      return;
    }

    this.paySaving.set(true); this.payError.set('');
    this.api.post(`quotations/${q.id}/payments`,
      { paymentDate: v.paymentDate, amount, mode: v.mode, reference: v.reference ?? '' }).subscribe({
      next: () => {
        this.paySaving.set(false);
        this.payFor.set(null);               // the payment is saved: close the form
        this.load();                         // refreshes the amounts in the table
      },
      error: (e: any) => {
        this.paySaving.set(false);
        this.payError.set(e.error?.message ?? 'Could not record the payment.');
      }
    });
  }
}