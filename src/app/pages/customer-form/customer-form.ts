import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { Api } from '../../core/service/api';
import { Agent } from '../../core/models';

interface Field { k: string; l: string; t?: string; req?: boolean; select?: 'agent' | 'district' | 'industryArea' | 'plot'; span?: number; }
interface Section { title: string; fields: Field[]; }
interface PlotOption { id: number; plotNumber: string; areaSqm?: number | null; ratePerSqm?: number | null; }
const NO_DISTRICT = 'District not set';

@Component({
  selector: 'app-customer-form',
  imports: [ReactiveFormsModule, RouterLink],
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

  sections: Section[] = [
    { title: 'Applicant Basic Details', fields: [
      { k: 'applicantName', l: 'Company Owner/Head/Current Lessee', req: true },
      { k: 'designation', l: 'Designation' },
      { k: 'contactPerson', l: 'Contact person', req: true },
      { k: 'mobile', l: 'Mobile number', req: true },
      { k: 'altMobile', l: 'Alternate mobile' },
      { k: 'email', l: 'Primary contact email ID', t: 'email' } ] },
    { title: 'RO Details', fields: [
      { k: 'agentId', l: 'Assigned agent', select: 'agent' },
      { k: 'leadSource', l: 'Lead source' },
      { k: 'enquiryDate', l: 'Date of enquiry', t: 'date' } ] },
    { title: 'Company Details', fields: [
      { k: 'companyName', l: 'Company Name', req: true },          // the API requires CompanyName
      { k: 'industryType', l: 'Industry type' },
      { k: 'website', l: 'Website' },
      { k: 'district', l: 'District', select: 'district' },
      { k: 'industryArea', l: 'Industry / MIDC Area', select: 'industryArea' },
      { k: 'midcPlotRecordId', l: 'Plot number', select: 'plot' },
      { k: 'city', l: 'City' },
      { k: 'state', l: 'State' },
      { k: 'address', l: 'Company address', t: 'textarea', span: 2 } ] }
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
    companyName: ['', Validators.required],
    website: [''],
    leadSource: [''],
    enquiryDate: [new Date().toISOString().slice(0, 10)],
    agentId: [null as number | null]
  });

  col(c: Field) { return c.span === 2 ? 'col-12 col-md-8' : 'col-12 col-sm-6 col-md-4'; }

  plotLabel(p: PlotOption) {
    return p.areaSqm ? `${p.plotNumber} · ${p.areaSqm} sq m` : p.plotNumber;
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
          ...c, district, industryArea: area, midcPlotRecordId: c.midcPlotRecordId ?? null,
          enquiryDate: c.enquiryDate?.slice(0, 10)
        }, { emitEvent: false });

        this.districts.update(d => this.withSaved(d, district));
        this.areas$(district).subscribe(a => this.areas.set(this.withSaved(a, area)));
        this.plots$(area).subscribe(list => {
          if (rec && !list.some(x => x.id === rec.id)) list = [{ id: rec.id, plotNumber: rec.plotNumber, areaSqm: rec.areaSqm, ratePerSqm: rec.ratePerSqm }, ...list];
          this.plots.set(list);
        });
      });
    }
  }

  save() {
    this.submitted.set(true);
    if (this.f.invalid) {
      this.f.markAllAsTouched();
      this.error.set('Please fix the highlighted fields.');
      return;
    }
    this.saving.set(true);
    this.error.set('');

    const { industryArea, ...raw } = this.f.getRawValue();
    const body = { ...raw, district: raw.district === NO_DISTRICT ? '' : raw.district };
    const req = this.id ? this.api.put(`customers/${this.id}`, body) : this.api.post<any>('customers', body);

    req.subscribe({
      next: (r: any) => {
        this.saving.set(false);
        this.router.navigate(['/customers', this.id || r.id]);
      },
      error: e => {
        this.saving.set(false);
        this.error.set(e.error?.message ?? 'Could not save.');
      }
    });
  }
}