import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { Api } from '../../core/service/api';
import { TPipe } from '../../core/pipes/t-pipe';
import { Agent } from '../../core/models';

interface Field { k: string; l: string; t?: string; req?: boolean; select?: 'agent' | 'district' | 'industryArea' | 'plot'; span?: number; }
interface Section { title: string; fields: Field[]; }
interface PlotOption { id: number; plotNumber: string; areaSqm?: number | null; ratePerSqm?: number | null; }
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
  imports: [TPipe, ReactiveFormsModule, FormsModule, RouterLink, DecimalPipe],
  templateUrl: './customer-form.html',
  styleUrl: './customer-form.css',
})
export class CustomerForm implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(Api);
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

  sections: Section[] = [
    { title: 'Applicant Basic Details', fields: [
      { k: 'applicantName', l: 'Company Owner/Head/Current Lessee', req: true },
      { k: 'designation', l: 'Designation' },
      { k: 'contactPerson', l: 'Contact person', req: true },
      { k: 'mobile', l: 'Mobile number', req: true },
      // { k: 'altMobile', l: 'Alternate mobile' },
        { k: 'address', l: 'Address' },
      { k: 'email', l: 'Primary contact email ID', t: 'email' } ] },
    { title: 'RO Details', fields: [
      { k: 'agentId', l: 'Assigned agent', select: 'agent' },
      { k: 'leadSource', l: 'Lead source' },
      { k: 'enquiryDate', l: 'Date of enquiry', t: 'date' } ] },
    // optional: shown on the quotation PDF (name, address). Leave blank to use the applicant name.
    // { title: 'Company Details (optional)', fields: [
    //   { k: 'companyName', l: 'Company name' },
    //   { k: 'industryType', l: 'Industry type' },
    //   { k: 'website', l: 'Website' },
    //   { k: 'city', l: 'City' },
    //   { k: 'state', l: 'State' },
    //   { k: 'address', l: 'Company address', t: 'textarea', span: 2 } ] },
    { title: 'Plot Details', fields: [
      { k: 'district', l: 'District', select: 'district' },
      { k: 'industryArea', l: 'Industry Area', select: 'industryArea' },
      { k: 'midcPlotRecordId', l: 'Plot number', select: 'plot' } ] }
  ];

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

  // the plot currently chosen in the dropdown (used for the "no area / rate" hint)
  selectedPlot(): PlotOption | null {
    const id = this.f.controls.midcPlotRecordId.value;
    return id == null ? null : this.plots().find(x => x.id === id) ?? null;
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
  // fill area / rate from the chosen plot, but never overwrite typed values with nothing
  fillFromPlot() {
    const p = this.selectedPlot();
    if (!p) return;
    this.f.patchValue({
      areaSqm: p.areaSqm ?? this.f.value.areaSqm ?? 0,
      midcRate: p.ratePerSqm ?? this.f.value.midcRate ?? 0
    });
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
        if (this.f.controls.industryArea.value !== v.industryArea) return; // area changed meanwhile
        this.plots.update(list => list.some(x => x.id === p.id) ? list : [p, ...list]);
        this.f.patchValue({ midcPlotRecordId: p.id });
        this.fillFromPlot();
        this.manualPlot = '';
        this.showManual.set(false);
      },
      error: e => { this.addingPlot.set(false); this.plotError.set(e.error?.message ?? 'Could not add the plot.'); }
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

  // catchError keeps the valueChanges pipeline alive if one request fails
  private areas$(district?: string | null) {
    return district
      ? this.api.get<string[]>('plot-options/areas', { district }).pipe(catchError(() => of([] as string[])))
      : of([] as string[]);
  }

  private plots$(area?: string | null) {
    return area
      ? this.api.get<any[]>('plot-options/plots', { area }).pipe(
          map(p => (p ?? []).filter(x => x.id).map(x => ({
            id: x.id as number,
            plotNumber: x.plotNumber as string,
            areaSqm: x.areaSqm as number | null,
            ratePerSqm: x.ratePerSqm as number | null
          } as PlotOption))),
          catchError(() => of([] as PlotOption[])))
      : of([] as PlotOption[]);
  }

  ngOnInit() {
    this.api.get<Agent[]>('agents', { activeOnly: true }).subscribe(a => this.agents.set(a));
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
          if (rec && !list.some(x => x.id === rec.id)) list = [{ id: rec.id, plotNumber: rec.plotNumber, areaSqm: rec.areaSqm, ratePerSqm: rec.ratePerSqm }, ...list];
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
      companyName: raw.companyName?.trim() || raw.applicantName,   // the API requires CompanyName
      district: raw.district === NO_DISTRICT ? '' : raw.district
    };
    const req = this.id ? this.api.put(`customers/${this.id}`, body) : this.api.post<any>('customers', body);

    const fail = (e: any) => { this.saving.set(false); this.error.set(e.error?.message ?? 'Could not save.'); };

    req.subscribe({
      next: (r: any) => {
        this.id = this.id || r.id;                  // a retry updates instead of creating a duplicate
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
}