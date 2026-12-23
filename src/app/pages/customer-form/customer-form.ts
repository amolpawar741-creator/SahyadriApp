import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { Api } from '../../core/service/api';
import { Auth } from '../../core/service/auth';
import { Agent } from '../../core/models';

interface Field { k: string; l: string; t?: string; req?: boolean; select?: 'agent'; span?: number; }
interface Section { title: string; fields: Field[]; }
interface PlotOption {
  id: number;
  plotNumber: string;
  areaSqm?: number | null;
  ratePerSqm?: number | null;
  gisUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}
interface Stage { milestone: string; percent: number; }
const NO_DISTRICT = 'District not set';
const DEFAULT_SCHEDULE: Stage[] = [
  { milestone: 'MOU Signing / Work Commencement', percent: 5 },
  { milestone: 'Application / Documentation / Processing Stage', percent: 5 },
  { milestone: 'LAC / Offer Stage', percent: 50 },
  { milestone: 'Allotment / Compliance Stage', percent: 25 },
  { milestone: 'Final Coordination / Possession Support', percent: 15 }
];

@Component({
  selector: 'app-customer-form',
  imports: [ReactiveFormsModule, FormsModule, RouterLink, DecimalPipe],
  templateUrl: './customer-form.html',
  styleUrl: './customer-form.css',
})
export class CustomerForm implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(Api);
  private auth = inject(Auth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  id = 0;
  agents = signal<Agent[]>([]);
  districts = signal<string[]>([]);
  areas = signal<string[]>([]);
  plots = signal<PlotOption[]>([]);
  loadingPlots = signal(false);
  error = signal('');
  saving = signal(false);
  submitted = signal(false);

  schedule = signal<Stage[]>(DEFAULT_SCHEDULE.map(r => ({ ...r })));
  showManual = signal(false);
  addingPlot = signal(false);
  plotError = signal('');
  manualPlot = '';

  sections = computed<Section[]>(() => {
    const list: Section[] = [
      {
        title: 'Applicant Basic Details',
        fields: [
          { k: 'applicantName', l: 'Company Owner/Head/Current Lessee', req: true },
          { k: 'designation', l: 'Designation' },
          { k: 'contactPerson', l: 'Contact person', req: true },
          { k: 'mobile', l: 'Mobile number', req: true },
          { k: 'address', l: 'Customer address' },
          { k: 'email', l: 'Primary contact email ID', t: 'email' }
        ]
      }
    ];

    if (this.auth.isAdmin()) {
      list.push({
        title: 'RO Details',
        fields: [
          { k: 'agentId', l: 'Assigned agent', select: 'agent' },
          { k: 'leadSource', l: 'Lead source' },
          { k: 'enquiryDate', l: 'Date of enquiry', t: 'date' }
        ]
      });
    }

    return list;
  });

  f = this.fb.group({
    applicantName: ['', Validators.required],
    contactPerson: ['', Validators.required],
    designation: [''],
    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    altMobile: [''],
    email: ['', Validators.email],
    address: [''],
    city: [''],
    district: [''],
    industryArea: [''],                              // only filters the plot list; not saved
    midcPlotRecordId: [null as number | null],
    state: ['Maharashtra'],
    industryType: [''],
    companyName: [''],
    website: [''],
    leadSource: [''],
    enquiryDate: [new Date().toISOString().slice(0, 10)],
    agentId: [null as number | null],
    areaSqm: [0, Validators.min(0)],
    midcRate: [0, Validators.min(0)],
    consultancyRate: [0, Validators.min(0)]
  });

  col(c: Field) { return c.span === 2 ? 'col-12 col-md-8' : 'col-12 col-sm-6 col-md-4'; }

  plotLabel(p: PlotOption) {
    return p.areaSqm ? `${p.plotNumber} · ${p.areaSqm} sq m` : p.plotNumber;
  }

  selectedPlot(): PlotOption | undefined {
    const id = this.f.controls.midcPlotRecordId.value;
    return id ? this.plots().find(x => x.id === id) : undefined;
  }

  openGis() {
    const p = this.selectedPlot();
    if (p?.gisUrl && p.gisUrl.includes('/MIDCGISPortal/')) {
      window.open(p.gisUrl, '_blank', 'noopener');
      return;
    }
    const fallback = new URL('https://midcindia.org');
    fallback.pathname = '/MIDCGISPortal/';
    window.open(fallback.toString(), '_blank', 'noopener');
  }

  openMap() {
    const p = this.selectedPlot();
    if (!p) return;

    const url = new URL('https://google.com');
    url.pathname = '/maps/search/';
    url.searchParams.set('api', '1');

    if (p.latitude != null && p.longitude != null) {
      url.searchParams.set('query', `${p.latitude},${p.longitude}`);
    } else {
      const query = [
        p.plotNumber,
        this.f.controls.industryArea.value,
        this.f.controls.district.value,
        'MIDC Maharashtra'
      ].filter(Boolean).join(' ');
      url.searchParams.set('query', query);
    }

    window.open(url.toString(), '_blank', 'noopener');
  }

  // ---------- payment schedule ----------
  fee() { return +(this.f.value.areaSqm ?? 0) * +(this.f.value.consultancyRate ?? 0); }
  plotValue() { return +(this.f.value.areaSqm ?? 0) * +(this.f.value.midcRate ?? 0); }
  scheduleTotal() { return Math.round(this.schedule().reduce((s, r) => s + (+r.percent || 0), 0) * 100) / 100; }
  scheduleOk() { return this.scheduleTotal() === 100 && this.schedule().every(r => r.milestone.trim()); }
  setRow(i: number, field: keyof Stage, value: any) {
    this.schedule.update(rows => rows.map((r, k) => k === i ? { ...r, [field]: field === 'percent' ? +value : value } : r));
  }
  addRow() { this.schedule.update(rows => [...rows, { milestone: '', percent: 0 }]); }
  removeRow(i: number) { this.schedule.update(rows => rows.filter((_, k) => k !== i)); }

  // ---------- plot ----------
  fillFromPlot() {
    this.showManual.set(false);
    this.plotError.set('');
    const p = this.plots().find(x => x.id === this.f.value.midcPlotRecordId);
    if (p) this.f.patchValue({ areaSqm: p.areaSqm ?? 0, midcRate: p.ratePerSqm ?? 0 });
  }

  toggleManualPlot() {
    const next = !this.showManual();
    this.showManual.set(next);
    this.plotError.set('');
    this.manualPlot = '';
    if (next) {
      this.f.patchValue({
        midcPlotRecordId: null,
        areaSqm: 0,
        midcRate: 0,
        consultancyRate: 0
      });
    }
  }

  addManualPlot() {
    const v = this.f.getRawValue();
    const plotNumber = this.manualPlot.trim();
    if (!plotNumber || !v.industryArea || this.addingPlot()) return;
    this.addingPlot.set(true);
    this.plotError.set('');
    this.api.post<PlotOption>('plot-options/manual-plot', {
      district: v.district === NO_DISTRICT ? '' : v.district,
      industrialArea: v.industryArea, plotNumber,
      areaSqm: +(v.areaSqm ?? 0), ratePerSqm: +(v.midcRate ?? 0)
    }).subscribe({
      next: p => {
        this.addingPlot.set(false);
        if (this.f.controls.industryArea.value !== v.industryArea) return;
        const addedPlot: PlotOption = {
          ...p,
          areaSqm: p.areaSqm ?? +(v.areaSqm ?? 0),
          ratePerSqm: p.ratePerSqm ?? +(v.midcRate ?? 0)
        };
        this.plots.update(list => list.some(x => x.id === addedPlot.id) ? list : [addedPlot, ...list]);
        this.f.patchValue({
          midcPlotRecordId: addedPlot.id,
          areaSqm: addedPlot.areaSqm ?? 0,
          midcRate: addedPlot.ratePerSqm ?? 0
        });
        this.manualPlot = '';
        this.showManual.set(false);
      },
      error: (e: any) => { this.addingPlot.set(false); this.plotError.set(e.error?.message ?? 'Could not add the plot.'); }
    });
  }

  invalid(k: string) {
    const c = this.f.get(k);
    return !!c && c.invalid && (c.touched || this.submitted());
  }

  errMsg(k: string) {
    const e = this.f.get(k)?.errors;
    if (!e) return '';
    if (e['required']) return 'This field is required';
    if (e['pattern']) return 'Enter a valid 10-digit mobile number';
    if (e['email']) return 'Enter a valid email address';
    return 'Check this field';
  }

  private withSaved(list: string[], saved?: string | null) {
    return saved && !list.includes(saved) ? [saved, ...list] : list;
  }

  private areas$(district?: string | null) {
    return district
      ? this.api.get<string[]>('plot-options/areas', { district }).pipe(catchError(() => of([] as string[])))
      : of([] as string[]);
  }

  private plots$(area?: string | null) {
    return area
      ? this.api.get<any[]>('plot-options/plots', { area }).pipe(
          map(p => (p ?? [])
            .map(x => ({
              id: (x.id ?? x.Id) as number,
              plotNumber: (x.plotNumber ?? x.PlotNumber) as string,
              areaSqm: (x.areaSqm ?? x.AreaSqm) as number | null,
              ratePerSqm: (x.ratePerSqm ?? x.RatePerSqm) as number | null,
              gisUrl: (x.gisUrl ?? x.GisUrl) as string | null,
              latitude: (x.latitude ?? x.Latitude) as number | null,
              longitude: (x.longitude ?? x.Longitude) as number | null
            } as PlotOption))
            .filter(x => !!x.id && !!x.plotNumber)),
          catchError(() => of([] as PlotOption[])))
      : of([] as PlotOption[]);
  }

  ngOnInit() {
    if (this.auth.isAdmin()) {
      this.api.get<Agent[]>('agents', { activeOnly: true }).subscribe(a => this.agents.set(a));
    }
    this.api.get<string[]>('plot-options/districts').subscribe(d =>
      this.districts.set(this.withSaved(d, this.f.controls.district.value)));

    this.f.controls.district.valueChanges.pipe(switchMap(d => {
      this.f.patchValue({ industryArea: '' });
      this.areas.set([]);
      return this.areas$(d);
    })).subscribe(a => this.areas.set(a));

    this.f.controls.industryArea.valueChanges.pipe(switchMap(a => {
      this.f.patchValue({ midcPlotRecordId: null });
      this.plots.set([]);
      this.showManual.set(false);
      this.loadingPlots.set(!!a);
      return this.plots$(a);
    })).subscribe(p => { this.plots.set(p); this.loadingPlots.set(false); });

    this.id = +(this.route.snapshot.paramMap.get('id') ?? 0);
    if (this.id) {
      this.api.get<any>(`customers/${this.id}`).subscribe(c => {
        const rec = c.midcPlotRecord;
        const area: string = rec?.industrialArea ?? c.industryArea ?? '';
        const district: string = rec?.district || c.district || (area ? NO_DISTRICT : '');
        this.f.patchValue({
          ...c, applicantName: c.applicantName || c.companyName, district, industryArea: area,
          midcPlotRecordId: c.midcPlotRecordId ?? null, enquiryDate: c.enquiryDate?.slice(0, 10)
        }, { emitEvent: false });

        this.districts.update(d => this.withSaved(d, district));
        this.areas$(district).subscribe(a => this.areas.set(this.withSaved(a, area)));
        this.plots$(area).subscribe(list => {
          if (rec && !list.some(x => x.id === rec.id)) {
            list = [{
              id: rec.id,
              plotNumber: rec.plotNumber,
              areaSqm: rec.areaSqm,
              ratePerSqm: rec.ratePerSqm,
              gisUrl: rec.gisUrl,
              latitude: rec.latitude,
              longitude: rec.longitude
            }, ...list];
          }
          this.plots.set(list);
        });
      });

      this.api.get<any>(`customers/${this.id}/fee-schedule`).subscribe({
        next: s => {
          this.f.patchValue({ areaSqm: s.areaSqm, midcRate: s.midcRate, consultancyRate: s.consultancyRate });
          if (s.paymentSchedule) {
            this.schedule.set(JSON.parse(s.paymentSchedule).map((r: any) =>
              ({ milestone: r.Milestone ?? r.milestone, percent: r.Percent ?? r.percent })));
          }
        },
        error: () => this.error.set('Could not load the payment schedule. Reload before saving.')
      });
    }
  }

  save() {
    if (this.saving()) return;
    this.submitted.set(true);
    if (this.f.invalid || !this.scheduleOk()) {
      this.f.markAllAsTouched();
      this.error.set('Please fix the highlighted fields.');
      return;
    }
    this.saving.set(true);
    this.error.set('');

    const { industryArea, areaSqm, midcRate, consultancyRate, ...raw } = this.f.getRawValue();
    const body = {
      ...raw,
      companyName: raw.applicantName,
      district: raw.district === NO_DISTRICT ? '' : raw.district
    };
    const req = this.id ? this.api.put(`customers/${this.id}`, body) : this.api.post<any>('customers', body);

    const fail = (e: any) => { this.saving.set(false); this.error.set(e.error?.message ?? 'Could not save.'); };

    req.subscribe({
      next: (r: any) => {
        this.id = this.id || r.id;
        this.api.put(`customers/${this.id}/fee-schedule`, {
          areaSqm: +(areaSqm ?? 0), midcRate: +(midcRate ?? 0), consultancyRate: +(consultancyRate ?? 0),
          paymentSchedule: JSON.stringify(this.schedule())
        }).subscribe({
          next: () => { this.saving.set(false); this.router.navigate(['/customers', this.id]); },
          error: fail
        });
      },
      error: fail
    });
  }

   // ... your existing code ...

  // ---------- amount in words (Indian system: Thousand, Lakh, Crore) ----------
  private readonly ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven',
    'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  private readonly tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  private below100(n: number): string {
    return n < 20 ? this.ones[n] : this.tens[Math.floor(n / 10)] + (n % 10 ? '-' + this.ones[n % 10] : '');
  }

  private below1000(n: number): string {
    const h = Math.floor(n / 100), r = n % 100;
    return (h ? this.ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? this.below100(r) : '');
  }

  private wordsInt(n: number): string {
    if (n <= 0) return '';
    const parts: string[] = [];
    const crore = Math.floor(n / 10000000);
    if (crore) { parts.push(this.wordsInt(crore) + ' Crore'); n %= 10000000; }
    const lakh = Math.floor(n / 100000);
    if (lakh) { parts.push(this.below100(lakh) + ' Lakh'); n %= 100000; }
    const thousand = Math.floor(n / 1000);
    if (thousand) { parts.push(this.below100(thousand) + ' Thousand'); n %= 1000; }
    if (n) parts.push(this.below1000(n));
    return parts.join(' ');
  }

  amountInWords(value: number | null | undefined): string {
    const v = Math.round(Math.abs(+(value ?? 0)) * 100) / 100;
    const rupees = Math.floor(v);
    const paise = Math.round((v - rupees) * 100);
    if (rupees === 0 && paise === 0) return 'Rupees Zero Only';
    let text = 'Rupees ' + (rupees ? this.wordsInt(rupees) : 'Zero');
    if (paise) text += ' and ' + this.below100(paise) + ' Paise';
    return text + ' Only';
  }
}
