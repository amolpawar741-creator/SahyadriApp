import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../../core/service/api';
import { TPipe } from '../../core/pipes/t-pipe';


interface ChannelResult { sent: boolean; error?: string | null; }
interface SendResponse { link: string; expiresAt: string; email?: ChannelResult | null; sms?: ChannelResult | null; }


@Component({
  selector: 'app-quotations',
  imports: [TPipe, ReactiveFormsModule, FormsModule, DecimalPipe],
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

  sendFor = signal<any | null>(null);
  detailsFor = signal<any | null>(null);   // quotation whose payment details are open
  sending = signal(false);
  sendResult = signal<SendResponse | null>(null);
  sendError = signal('');
  viaEmail = true;
  viaSms = false;            // turn on once SMS is set up on the server
  readonly validDays = 7;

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
      if (this.f.controls.customerId.value === customerId) this.rows.set(r);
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

  // "Newasa · FD-21 · 1000 sq m": only the parts that exist
  plotLabel(p: any) {
    return [p.location, p.plotNumber, p.areaSqm ? `${p.areaSqm} sq m` : null].filter(Boolean).join(' \u00b7 ');
  }

  // amount in words, Indian system (Lakh / Crore), rounded to whole rupees like the amount shown
  words(value: number): string {
    let n = Math.round(+value || 0);
    if (n === 0) return 'Rupees Zero Only';
    const neg = n < 0;
    n = Math.abs(n);
    const one = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
      'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const ten = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const below100 = (x: number) => x < 20 ? one[x] : ten[Math.floor(x / 10)] + (x % 10 ? '-' + one[x % 10] : '');
    const below1000 = (x: number) =>
      (x >= 100 ? one[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? below100(x % 100) : '');
    const parts: string[] = [];
    for (const [div, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']] as [number, string][]) {
      if (n >= div) { parts.push(below1000(Math.floor(n / div)) + ' ' + name); n %= div; }
    }
    if (n > 0) parts.push(below1000(n));
    return `${neg ? 'Minus ' : ''}Rupees ${parts.join(' ')} Only`;
  }

  // mirrors the server-side formulas (server is the source of truth)
  calc() {
    const v = this.f.getRawValue();
    const area = +(v.areaSqm ?? 0);
    const fee = area * +(v.consultancyRate ?? 0);
    const plot = area * +(v.midcRate ?? 0);
    return { plot, fee, commercial: plot + fee, balance: fee - +(v.advanceAmount ?? 0) };
  }

  create() {
    if (this.f.invalid || this.saving() || !this.scheduleOk()) return;
    const v = this.f.getRawValue();
    this.saving.set(true);
    const body = {
      ...v,
      plotId: null,                          // old Plots table, not used any more
      midcPlotRecordId: v.plotId,            // the id the API validates and saves
      validUntil: v.validUntil || null,
      paymentSchedule: JSON.stringify(this.schedule())
    };
    this.api.post<any>('quotations', body).subscribe({
      next: q => {
        this.saving.set(false);
        this.error.set('');
        this.f.reset(this.defaults);
        this.customerInfo.set(null);
        this.plots.set([]); this.plotNote.set('');
        this.schedule.set(Quotations.DEFAULT_SCHEDULE.map(r => ({ ...r })));
        this.load();
        this.downloadMou(v.customerId!, q?.id);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e.error?.message ?? 'Could not create quotation.');
      }
    });
  }

  // Indian grouping: 10,00,000
  inr(v: any) { return '\u20b9' + Math.round(+v || 0).toLocaleString('en-IN'); }

  openDetails(q: any) { this.detailsFor.set(q); }
  closeDetails() { this.detailsFor.set(null); }
  // advance + payments recorded so far
  receivedOf(q: any) { return (+q.paid || 0) + (+q.advanceAmount || 0); }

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
      error: e => { this.sending.set(false); this.sendError.set(e.error?.message ?? 'Could not send. Please try again.'); }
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
      error: async e => {
        tab?.close();
        const msg = e.error instanceof Blob ? await e.error.text() : (e.message ?? 'Unknown error');
        alert('Could not get the PDF: ' + msg.slice(0, 300));
      }
    });
  }

  pay(q: any) {
    const amount = +(prompt(`Amount received (outstanding ₹${Math.round(q.outstanding)})`) ?? 0);
    if (!amount) return;
    const mode = prompt('Payment mode (Cash / UPI / NEFT / Cheque)', 'UPI') ?? 'UPI';
    this.api.post(`quotations/${q.id}/payments`, { paymentDate: new Date().toISOString().slice(0, 10), amount, mode, reference: '' })
      .subscribe({ next: () => this.load(), error: e => alert(e.error?.message ?? 'Could not record payment.') });
  }
}