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
  interestFor = signal<any | null>(null);
  il = { turnover: '', investment: '', employees: null as number | null, existingAddress: '' };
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

  if (n === 0) return 'शून्य रुपये फक्त';

  const one = [
    '', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा',
    'सात', 'आठ', 'नऊ', 'दहा', 'अकरा', 'बारा',
    'तेरा', 'चौदा', 'पंधरा', 'सोळा', 'सतरा',
    'अठरा', 'एकोणीस'
  ];

  const ten = [
    '', '', 'वीस', 'तीस', 'चाळीस', 'पन्नास',
    'साठ', 'सत्तर', 'ऐंशी', 'नव्वद'
  ];

  const below100 = (x: number): string => {
    if (x < 20) return one[x];

    const t = ten[Math.floor(x / 10)];
    const u = x % 10;

    // Marathi number names from 21 to 99
    const special: Record<number, string> = {
      21: 'एकवीस', 22: 'बावीस', 23: 'तेवीस',
      24: 'चोवीस', 25: 'पंचवीस', 26: 'सव्वीस',
      27: 'सत्तावीस', 28: 'अठ्ठावीस', 29: 'एकोणतीस',
      31: 'एकतीस', 32: 'बत्तीस', 33: 'तेहतीस',
      34: 'चौतीस', 35: 'पस्तीस', 36: 'छत्तीस',
      37: 'सदतीस', 38: 'अडतीस', 39: 'एकोणचाळीस',
      41: 'एक्केचाळीस', 42: 'बेचाळीस', 43: 'त्रेचाळीस',
      44: 'चव्वेचाळीस', 45: 'पंचेचाळीस',
      46: 'सेहेचाळीस', 47: 'सत्तेचाळीस',
      48: 'अठ्ठेचाळीस', 49: 'एकोणपन्नास',
      51: 'एकावन्न', 52: 'बावन्न', 53: 'त्रेपन्न',
      54: 'चोपन्न', 55: 'पंचावन्न', 56: 'छप्पन्न',
      57: 'सत्तावन्न', 58: 'अठ्ठावन्न', 59: 'एकोणसाठ',
      61: 'एकसष्ट', 62: 'बासष्ट', 63: 'त्रेसष्ट',
      64: 'चौसष्ट', 65: 'पासष्ट', 66: 'सहासष्ट',
      67: 'सदुसष्ट', 68: 'अडुसष्ट', 69: 'एकोणसत्तर',
      71: 'एकाहत्तर', 72: 'बहात्तर', 73: 'त्र्याहत्तर',
      74: 'चौर्‍याहत्तर', 75: 'पंचाहत्तर',
      76: 'शहात्तर', 77: 'सत्त्याहत्तर',
      78: 'अठ्ठ्याहत्तर', 79: 'एकोणऐंशी',
      81: 'एक्याऐंशी', 82: 'ब्याऐंशी', 83: 'त्र्याऐंशी',
      84: 'चौऱ्याऐंशी', 85: 'पंच्याऐंशी',
      86: 'शहाऐंशी', 87: 'सत्त्याऐंशी',
      88: 'अठ्ठ्याऐंशी', 89: 'एकोणनव्वद',
      91: 'एक्याण्णव', 92: 'ब्याण्णव', 93: 'त्र्याण्णव',
      94: 'चौऱ्याण्णव', 95: 'पंच्याण्णव',
      96: 'शहाण्णव', 97: 'सत्त्याण्णव',
      98: 'अठ्ठ्याण्णव', 99: 'नव्याण्णव'
    };

    return special[x] || (u === 0 ? t : `${t} ${one[u]}`);
  };

  const below1000 = (x: number): string => {
    const parts: string[] = [];

    if (x >= 100) {
      const hundreds: Record<number, string> = {
        1: 'एकशे', 2: 'दोनशे', 3: 'तीनशे',
        4: 'चारशे', 5: 'पाचशे', 6: 'सहाशे',
        7: 'सातशे', 8: 'आठशे', 9: 'नऊशे'
      };

      parts.push(hundreds[Math.floor(x / 100)]);
      x %= 100;
    }

    if (x > 0) parts.push(below100(x));

    return parts.join(' ');
  };

  const parts: string[] = [];

  const units: [number, string][] = [
    [10000000, 'कोटी'],
    [100000, 'लाख'],
    [1000, 'हजार']
  ];

  for (const [div, name] of units) {
    if (n >= div) {
      parts.push(`${below1000(Math.floor(n / div))} ${name}`);
      n %= div;
    }
  }

  if (n > 0) parts.push(below1000(n));

  return `${parts.join(' ')} रुपये फक्त`;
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
        // this.downloadMou(v.customerId!, q?.id);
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

  openInterest(q: any) {
  this.il = { turnover: '', investment: '', employees: null, existingAddress: this.custOf(q)?.address ?? '' };
  this.interestFor.set(q);
}
closeInterest() { this.interestFor.set(null); }

downloadInterest() {
  const q = this.interestFor();
  if (!q) return;
  const params: Record<string, any> = {};
  if (this.il.turnover.trim()) params['turnover'] = this.il.turnover.trim();
  if (this.il.investment.trim()) params['investment'] = this.il.investment.trim();
  if (this.il.employees) params['employees'] = this.il.employees;
  if (this.il.existingAddress.trim()) params['existingAddress'] = this.il.existingAddress.trim();
  this.openPdf(`quotations/${q.id}/interest-letter`, `Interest_Letter_${q.quotationNo}.pdf`, true, params);
  this.closeInterest();
}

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