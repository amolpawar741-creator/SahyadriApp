import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Api } from '../../core/service/api';

export interface PlotExportRow {
  id: number;
  regionalOffice: string;
  district: string;
  industrialArea: string;
  plotName: string;
  iaCode: string;
  propertyId: string;
  areaSqm: number;
  ratePerSqm: number;
  totalValue: number;
}

@Component({
  selector: 'app-plot-export',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe],
  templateUrl: './plot-export.html',
  styleUrl: './plot-export.css',
})
export class PlotExport implements OnInit {
  private api = inject(Api);

  districts = signal<string[]>([]);
  areas = signal<string[]>([]);
  plots = signal<PlotExportRow[]>([]);

  selectedDistrict = signal<string>('');
  selectedArea = signal<string>('');

  loadingAreas = signal(false);
  loadingPlots = signal(false);
  error = signal('');

  totalArea = computed(() =>
    this.plots().reduce((sum, p) => sum + (Number(p.areaSqm) || 0), 0)
  );

  ngOnInit(): void {
    this.api.get<string[]>('plot-export/districts').subscribe({
      next: res => this.districts.set(res),
      error: () => this.error.set('Could not load districts.')
    });
  }

  onDistrictChange(event: Event): void {
    const district = (event.target as HTMLSelectElement).value;
    this.selectedDistrict.set(district);
    this.selectedArea.set('');
    this.areas.set([]);
    this.plots.set([]);
    this.error.set('');

    if (!district) return;

    this.loadingAreas.set(true);
    this.api.get<string[]>('plot-export/areas', { district }).subscribe({
      next: res => {
        this.areas.set(res);
        this.loadingAreas.set(false);
      },
      error: () => {
        this.loadingAreas.set(false);
        this.error.set('Could not load industrial areas.');
      }
    });
  }

  onAreaChange(event: Event): void {
    const area = (event.target as HTMLSelectElement).value;
    this.selectedArea.set(area);
    this.plots.set([]);
    this.error.set('');

    if (!area || !this.selectedDistrict()) return;

    this.loadingPlots.set(true);
    this.api.get<PlotExportRow[]>('plot-export/plots', {
      district: this.selectedDistrict(),
      area
    }).subscribe({
      next: res => {
        this.plots.set(res);
        this.loadingPlots.set(false);
      },
      error: e => {
        this.loadingPlots.set(false);
        this.error.set(e.error?.message ?? 'Could not fetch plots.');
      }
    });
  }

  downloadExcel(): void {
    const rows = this.plots();
    if (!rows.length) return;

    const district = this.selectedDistrict();
    const area = this.selectedArea();

    const esc = (v: unknown) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const tableRows = rows
      .map(
        (r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${esc(r.regionalOffice)}</td>
          <td>${esc(r.district)}</td>
          <td>${esc(r.industrialArea)}</td>
          <td>${esc(r.plotName)}</td>
          <td>${esc(r.iaCode)}</td>
          <td>${esc(r.propertyId)}</td>
          <td>${Number(r.areaSqm || 0).toFixed(2)}</td>
          <td>${Number(r.ratePerSqm || 0).toFixed(2)}</td>
          <td>${Number(r.totalValue || 0).toFixed(2)}</td>
        </tr>`
      )
      .join('');

    const htmlExcel = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://w3.org">
      <head><meta charset="UTF-8"></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background:#0f2a5c;color:#ffffff;font-weight:bold;">
              <th>Sr. No.</th>
              <th>Regional Office</th>
              <th>District</th>
              <th>Industrial Area</th>
              <th>Plot Name / Number</th>
              <th>IA Code</th>
              <th>Property ID</th>
              <th>Area (sq.m.)</th>
              <th>Rate per sq.m. (INR)</th>
              <th>Total Plot Value (INR)</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
      </body>
      </html>`;

    const blob = new Blob([htmlExcel], {
      type: 'application/vnd.ms-excel;charset=utf-8;'
    });

    const safeName = `${district}_${area}_Plots`
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_|_$/g, '');

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
