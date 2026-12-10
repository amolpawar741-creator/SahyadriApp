import { Component, OnInit, inject, signal } from '@angular/core';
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

  ngOnInit() {
    this.loadDistricts(); this.loadLocs(); this.search();
  }

  loadDistricts() { this.api.get<string[]>('plot-options/districts').subscribe(d => this.districts.set(d)); }

  private clearAreaRate() {
    this.plot.patchValue({ areaSqm: 0, ratePerSqm: 0 });
    this.filledArea.set(false); this.filledRate.set(false);
  }

  setManual(on: boolean) {
    this.manual.set(on);
    this.plot.patchValue({ district: '', area: '', plotNumber: '', gisUrl: '' });
    this.clearAreaRate();
    this.areas.set([]); this.midcPlots.set([]); this.gisLink.set(''); this.error.set('');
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
      if (this.plot.controls.area.value === area) this.midcPlots.set(p);
    });
  }

  // picking a plot fills the GIS link, area and rate from the stored MIDC data
  onPlot() {
    const p = this.midcPlots().find(x => x.plotNumber === this.plot.controls.plotNumber.value);
    this.gisLink.set(p?.gisUrl || '');

    const area = Number(p?.areaSqm) || 0;
    const rate = Number(p?.ratePerSqm) || 0;
    this.plot.patchValue({ areaSqm: area, ratePerSqm: rate });
    this.filledArea.set(area > 0);
    this.filledRate.set(rate > 0);
  }

  // Find or create the MIDC location first, then save the plot against its id
  addPlot() {
    const { district, area, plotNumber, gisUrl, ...rest } = this.plot.getRawValue();
    const d = district.trim(), a = area.trim(), n = plotNumber.trim();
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
