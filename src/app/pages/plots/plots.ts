import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../../core/service/api';
import { PLOT_STATUSES, label } from '../../core/models';

@Component({
  selector: 'app-plots',
  imports: [FormsModule, ReactiveFormsModule, DecimalPipe],
  templateUrl: './plots.html',
  styleUrl: './plots.css',
})
export class Plots implements OnInit {
  private api = inject(Api); private fb = inject(FormBuilder);
  statuses = PLOT_STATUSES; label = label;
  locs = signal<any[]>([]); plots = signal<any[]>([]); error = signal('');
  districts = signal<string[]>([]); areas = signal<string[]>([]); midcPlots = signal<any[]>([]);
  gisLink = signal('');
  filledArea = signal(false); filledRate = signal(false);
  manual = signal(false);
  q: any = { locationId: '', status: '', category: '', minArea: '', maxArea: '' };

  plot = this.fb.nonNullable.group({
    gisUrl: [''], district: ['', Validators.required], area: ['', Validators.required], plotNumber: ['', Validators.required],
    areaSqm: [0, Validators.min(1)], ratePerSqm: [0, Validators.min(1)], category: ['Industrial'],
    status: ['VerificationPending'], isOfficiallyVerified: [false]
  });

  constructor() {
    // React to the plot number control itself, so the value is always current
    // (a (change) handler in the template can run before the form control has updated).
    this.plot.controls.plotNumber.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(v => this.applyPlot(v));
  }

  ngOnInit() {
    this.loadDistricts(); this.loadLocs(); this.search();
  }

  loadDistricts() { this.api.get<string[]>('plot-options/districts').subscribe(d => this.districts.set(d)); }

  private clearAreaRate() {
    this.plot.patchValue({ areaSqm: 0, ratePerSqm: 0 });
    this.filledArea.set(false); this.filledRate.set(false);
  }

  setManual(on: boolean) {
    if (on === this.manual()) return;
    this.error.set('');

    if (on) {
      // list -> manual: keep district, industrial area, plot number, area and rate exactly as selected,
      // and carry the GIS link into the paste box
      this.manual.set(true);
      if (this.gisLink()) this.plot.patchValue({ gisUrl: this.gisLink() });
      this.midcPlots.set([]);
      this.onDistrictTyped();            // reload the area suggestions for the kept district
    } else {
      // manual -> list: keep what was typed only if it exists in the MIDC list
      this.manual.set(false);
      this.restoreListSelection();
    }
  }

  private same(a: string, b: string) { return a.trim().toLowerCase() === b.trim().toLowerCase(); }

  // re-select district -> area -> plot in the MIDC list mode from the values already in the form
  private restoreListSelection() {
    const c = this.plot.controls;
    this.gisLink.set(''); this.midcPlots.set([]); this.areas.set([]);

    const district = this.districts().find(d => this.same(d, c.district.value));
    if (!district) {
      this.plot.patchValue({ district: '', area: '', plotNumber: '', gisUrl: '' });
      this.clearAreaRate();
      return;
    }
    c.district.setValue(district);       // use the list's exact spelling

    this.api.get<string[]>('plot-options/areas', { district }).subscribe(areas => {
      if (!this.same(c.district.value, district) || this.manual()) return;
      this.areas.set(areas);
      const area = areas.find(a => this.same(a, c.area.value));
      if (!area) { this.plot.patchValue({ area: '', plotNumber: '' }); this.clearAreaRate(); return; }
      c.area.setValue(area);

      this.api.get<any[]>('plot-options/plots', { area }).subscribe(list => {
        if (!this.same(c.area.value, area) || this.manual()) return;
        this.midcPlots.set(list);
        const match = list.find(x => this.norm(x.plotNumber ?? x.PlotNumber) === this.norm(c.plotNumber.value));
        if (match) c.plotNumber.setValue(match.plotNumber ?? match.PlotNumber);   // fills GIS link, area and rate
        else { this.plot.patchValue({ plotNumber: '' }); this.clearAreaRate(); }
      });
    });
  }

  // manual mode: suggest the areas of a district only when the typed name matches one
  onDistrictTyped() {
    const typed = this.plot.controls.district.value.trim().toLowerCase();
    const match = this.districts().find(d => d.toLowerCase() === typed);
    if (!match) { this.areas.set([]); return; }
    this.api.get<string[]>('plot-options/areas', { district: match }).subscribe(a => {
      if (this.plot.controls.district.value.trim().toLowerCase() === typed) this.areas.set(a);
    });
  }

  // the district dropdown is shared by both tabs
  onDistrictChange() {
    if (this.manual()) this.onDistrictTyped();   // manual: keep what was typed, just refresh the area suggestions
    else this.onDistrict();                      // list: clear area / plot and load the areas of this district
  }

  loadLocs() { this.api.get<any[]>('locations').subscribe(l => this.locs.set(l)); }
  search() { this.api.get<any[]>('plots', this.q).subscribe(p => this.plots.set(p)); }

  onDistrict() {
    this.plot.patchValue({ area: '', plotNumber: '' });
    this.clearAreaRate();
    this.areas.set([]); this.midcPlots.set([]); this.gisLink.set('');
    const district = this.plot.controls.district.value;
    if (!district) return;
    this.api.get<string[]>('plot-options/areas', { district }).subscribe(a => {
      if (this.plot.controls.district.value === district) this.areas.set(a);
    });
  }

  onArea() {
    this.plot.patchValue({ plotNumber: '' });
    this.clearAreaRate();
    this.midcPlots.set([]); this.gisLink.set('');
    const area = this.plot.controls.area.value;
    if (!area) return;
    this.api.get<any[]>('plot-options/plots', { area }).subscribe(p => {
      if (this.plot.controls.area.value !== area) return;
      this.midcPlots.set(p);
      // if a plot number was already chosen while the list was loading, apply it now
      this.applyPlot(this.plot.controls.plotNumber.value);
    });
  }

  // kept so an existing (change)="onPlot()" in the template still works
  onPlot() { this.applyPlot(this.plot.controls.plotNumber.value); }

  private norm(v: unknown) { return String(v ?? '').trim().toLowerCase(); }

  // the dropdown value is normally the plot number; fall back to the record id in case it holds that
  private findPlot(value: unknown) {
    const key = this.norm(value);
    if (!key) return undefined;
    const list = this.midcPlots();
    return list.find(x => this.norm(x.plotNumber ?? x.PlotNumber) === key)
        ?? list.find(x => String(x.id ?? x.Id) === String(value).trim());
  }

  // picking a plot fills the GIS link, area and rate from the stored MIDC data
  private applyPlot(value: string) {
    if (this.manual()) return;                       // manual mode: never overwrite what the user typed

    const key = this.norm(value);
    // accept camelCase or PascalCase keys from the API, and ignore case / spaces in the plot number
    const p = key ? this.findPlot(value) : undefined;

    this.gisLink.set(p?.gisUrl ?? p?.GisUrl ?? '');

    const area = Number(p?.areaSqm ?? p?.AreaSqm) || 0;
    const rate = Number(p?.ratePerSqm ?? p?.RatePerSqm) || 0;
    this.plot.patchValue({ areaSqm: area, ratePerSqm: rate }, { emitEvent: false });
    this.filledArea.set(area > 0);
    this.filledRate.set(rate > 0);
  }

  // Find or create the MIDC location first, then save the plot against its id
  addPlot() {
    const { district, area, plotNumber, gisUrl, ...rest } = this.plot.getRawValue();
    // in list mode always save the real plot number (never a record id)
    const d = district.trim(), a = area.trim();
    const n = (this.manual() ? plotNumber : (this.findPlot(plotNumber)?.plotNumber ?? plotNumber)).trim();
    if (!d || !a || !n) { this.error.set('District, industrial area and plot number are required.'); return; }

    // list mode saves the scraped GIS link; manual mode saves the pasted one
    const gis = this.manual() ? gisUrl.trim() : this.gisLink();
    if (this.manual() && gis && !/^https:\/\/gis\.midcindia\.org\/.*IACode=.*PropertyId=/i.test(gis)) {
      this.error.set('The GIS link should look like https://gis.midcindia.org/MIDCGISPortal/?IACode=...&PropertyId=...');
      return;
    }

    const location = { district: d, name: a, industrialArea: a, phase: n };
    const fail = (e: any) => this.error.set(e.error?.message ?? 'Could not save plot.');
    this.error.set('');
    this.api.post('locations', location).subscribe({
      next: (l: any) => this.api.post('plots', { ...rest, plotNumber: n, layoutUrl: gis || null, locationId: l.id }).subscribe({
        next: () => {
          this.plot.reset(); // back to the starting values
          this.filledArea.set(false); this.filledRate.set(false);
          this.areas.set([]); this.midcPlots.set([]); this.gisLink.set('');
          this.loadDistricts(); this.loadLocs(); this.search();
        },
        error: fail
      }),
      error: fail
    });
  }
}