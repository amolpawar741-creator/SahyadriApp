import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { Api } from '../../core/service/api';
import { FOLLOWUP_TYPES, STAGES, label } from '../../core/models';

interface PlotOption { id: number; plotNumber: string; areaSqm?: number | null; ratePerSqm?: number | null; }
const NO_DISTRICT = 'District not set';

@Component({
  selector: 'app-customer-detail',
  imports: [ReactiveFormsModule, FormsModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './customer-detail.html',
  styleUrl: './customer-detail.css',
})
export class CustomerDetail implements OnInit {
  private api = inject(Api); private route = inject(ActivatedRoute); private fb = inject(FormBuilder);
  stages = STAGES; types = FOLLOWUP_TYPES; label = label;
  c = signal<any>(null); history = signal<any[]>([]); matches = signal<any[]>([]); error = signal('');
  reqError = signal('');
  id = +this.route.snapshot.paramMap.get('id')!;

  // dropdown data for the plot requirement
  districts = signal<string[]>([]);
  areas = signal<string[]>([]);
  plots = signal<PlotOption[]>([]);
  loadingPlots = signal(false);
  private prefilled = false;

  fu = this.fb.nonNullable.group({
    followUpDate: [new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16), Validators.required],
    type: ['Call'], summary: ['', Validators.required], customerResponse: [''], stageAfter: ['Contacted'], nextAction: [''], nextFollowUpDate: ['']
  });

  req = this.fb.group({
    requiredDistrict: [''],
    requiredIndustrialArea: [''],
    midcPlotRecordId: [null as number | null],
    requiredAreaSqm: [0, [Validators.required, Validators.min(1)]],
    budget: [null as number | null]
  });

  constructor() {
    // district -> areas
    this.req.controls.requiredDistrict.valueChanges.pipe(
      switchMap(d => {
        this.req.patchValue({ requiredIndustrialArea: '' });
        this.areas.set([]);
        return this.areas$(d);
      }),
      takeUntilDestroyed()
    ).subscribe(a => this.areas.set(a));

    // area -> plots
    this.req.controls.requiredIndustrialArea.valueChanges.pipe(
      switchMap(a => {
        this.req.patchValue({ midcPlotRecordId: null });
        this.plots.set([]);
        this.loadingPlots.set(!!a);
        return this.plots$(a);
      }),
      takeUntilDestroyed()
    ).subscribe(p => { this.plots.set(p); this.loadingPlots.set(false); });

    // plot -> fill the area from the plot when MIDC has it
    this.req.controls.midcPlotRecordId.valueChanges.pipe(takeUntilDestroyed()).subscribe(id => {
      const p = this.plots().find(x => x.id === id);
      if (p?.areaSqm && p.areaSqm > 0) this.req.patchValue({ requiredAreaSqm: p.areaSqm }, { emitEvent: false });
    });
  }

  ngOnInit() {
    this.api.get<string[]>('plot-options/districts').subscribe(d =>
      this.districts.set(this.withSaved(d, this.req.controls.requiredDistrict.value)));
    this.reload();
  }

  plotLabel(p: PlotOption) { return p.areaSqm ? `${p.plotNumber} · ${p.areaSqm} Per Square Meter` : p.plotNumber; }

  private withSaved(list: string[], saved?: string | null) {
    return saved && !list.includes(saved) ? [saved, ...list] : list;
  }

  private areas$(district?: string | null) {
    return district && district !== NO_DISTRICT
      ? this.api.get<string[]>('plot-options/areas', { district }).pipe(catchError(() => of([] as string[])))
      : of([] as string[]);
  }

  private plots$(area?: string | null) {
    return area
      ? this.api.get<any[]>('plot-options/plots', { area }).pipe(
          map(p => (p ?? []).filter(x => x.id).map(x => ({
            id: x.id as number, plotNumber: x.plotNumber as string,
            areaSqm: x.areaSqm as number | null, ratePerSqm: x.ratePerSqm as number | null
          } as PlotOption))),
          catchError(() => of([] as PlotOption[])))
      : of([] as PlotOption[]);
  }

  reload() {
    this.api.get<any>(`customers/${this.id}`).subscribe(c => {
      this.c.set(c);
      this.fu.patchValue({ stageAfter: c.stage });
      if (!this.prefilled) { this.prefilled = true; this.prefill(c); }   // only the first time, never after "Add"
    });
    this.api.get<any[]>(`followups/customer/${this.id}`).subscribe(h => this.history.set(h));
  }

  // pre-select the plot the customer chose (district -> industrial area -> plot)
  private prefill(c: any) {
    const rec = c.midcPlotRecord;
    const area: string = rec?.industrialArea ?? '';
    const district: string = rec?.district || c.district || (area ? NO_DISTRICT : '');
    if (!district && !area) return;

    this.req.patchValue({
      requiredDistrict: district,
      requiredIndustrialArea: area,
      midcPlotRecordId: c.midcPlotRecordId ?? null,
      ...(rec?.areaSqm > 0 ? { requiredAreaSqm: rec.areaSqm } : {})
    }, { emitEvent: false });

    this.districts.update(d => this.withSaved(d, district));
    this.areas$(district).subscribe(a => this.areas.set(this.withSaved(a, area)));
    this.plots$(area).subscribe(list => {
      if (rec && !list.some(x => x.id === rec.id))
        list = [{ id: rec.id, plotNumber: rec.plotNumber, areaSqm: rec.areaSqm, ratePerSqm: rec.ratePerSqm }, ...list];
      this.plots.set(list);
    });
  }

  setStage(stage: string) { this.api.patch(`customers/${this.id}/stage`, { stage, isLost: false }).subscribe(() => this.reload()); }

  addFollowUp() {
    const v = this.fu.getRawValue();
    this.api.post('followups', { ...v, customerId: this.id, nextFollowUpDate: v.nextFollowUpDate || null }).subscribe({
      next: () => { this.error.set(''); this.fu.patchValue({ summary: '', customerResponse: '', nextAction: '', nextFollowUpDate: '' }); this.reload(); },
      error: e => this.error.set(e.error?.message ?? 'Could not save follow-up.') });
  }

  addReq() {
    const v = this.req.getRawValue();
    const body = {
      requiredDistrict: v.requiredDistrict && v.requiredDistrict !== NO_DISTRICT ? v.requiredDistrict : null,
      requiredIndustrialArea: v.requiredIndustrialArea || null,
      midcPlotRecordId: v.midcPlotRecordId,
      requiredAreaSqm: v.requiredAreaSqm,
      budget: v.budget || null            // 0 / empty means "no budget", otherwise every match showed "Over budget"
    };
    this.reqError.set('');
    this.api.post(`customers/${this.id}/requirements`, body).subscribe({
      next: () => this.reload(),
      error: e => this.reqError.set(e.error?.message ?? 'Could not save requirement.')
    });
  }

  match(reqId: number) { this.api.get<any[]>(`customers/${this.id}/requirements/${reqId}/matches`).subscribe(m => this.matches.set(m)); }
}