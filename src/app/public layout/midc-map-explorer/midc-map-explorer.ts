import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { API_URL } from '../../core/env/env';

export interface RegionalOffice {
  id: number;
  name: string;
}

export interface IndustrialAreaOption {
  id: number;
  areaName: string;
  districtName: string;
}

export interface MidcAreaDetail {
  id: number;
  regionalOfficeName: string;
  areaName: string;
  districtName: string;
  industryCategory: string;
  totalHectares?: number;
  overviewText?: string;
  waterInfra?: string;
  roadsInfra?: string;
  connectivityInfra?: string;
  electricityInfra?: string;
  supportFacilities?: string;
  pdfFileName?: string;
}

@Component({
  selector: 'app-midc-map-explorer',
  standalone: true,
  imports: [],
  templateUrl: './midc-map-explorer.html',
  styleUrl: './midc-map-explorer.css'
})
export class MidcMapExplorer implements OnInit {
  private http = inject(HttpClient);
  private sanitizer = inject(DomSanitizer);
  private baseUrl = `${API_URL}/midc-explorer`;

  offices = signal<RegionalOffice[]>([]);
  areas = signal<IndustrialAreaOption[]>([]);
  selectedOfficeId = signal<number | null>(null);
  selectedAreaId = signal<number | null>(null);

  loadingAreas = signal(false);
  searching = signal(false);
  error = signal('');
  areaDetail = signal<MidcAreaDetail | null>(null);

  // Builds safe URL pointing to src/assets/pdf/<PdfFileName>
  safePdfUrl = computed<SafeResourceUrl | null>(() => {
    const file = this.areaDetail()?.pdfFileName;
    if (!file) return null;
    const rawPath = `assets/midc_pdfs/${file}#toolbar=1&navpanes=0&view=FitH`;
    return this.sanitizer.bypassSecurityTrustResourceUrl(rawPath);
  });

  rawPdfLink = computed<string | null>(() => {
    const file = this.areaDetail()?.pdfFileName;
    return file ? `assets/midc_pdfs/${file}` : null;
  });

  ngOnInit(): void {
    this.http.get<RegionalOffice[]>(`${this.baseUrl}/regional-offices`).subscribe({
      next: (res) => {
        this.offices.set(res);
        // Optional: Pre-select AMRAVATI on load
        const defaultOffice = res.find(o => o.name === 'AMRAVATI') ?? res[0];
        if (defaultOffice) {
          this.selectedOfficeId.set(defaultOffice.id);
          this.onOfficeChange(defaultOffice.id, true);
        }
      },
      error: () => this.error.set('Unable to load Regional Offices.')
    });
  }

   onOfficeSelect(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    const id = val ? Number(val) : null;
    this.onOfficeChange(id);
  }

  onAreaSelect(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedAreaId.set(val ? Number(val) : null);
  }

  onOfficeChange(officeId: number | null, autoSearchFirst = false): void {
    this.selectedOfficeId.set(officeId);
    this.selectedAreaId.set(null);
    this.areas.set([]);

    if (!officeId) return;

    this.loadingAreas.set(true);
    this.http.get<IndustrialAreaOption[]>(`${this.baseUrl}/areas?regionalOfficeId=${officeId}`).subscribe({
      next: (res) => {
        this.areas.set(res);
        this.loadingAreas.set(false);
        if (autoSearchFirst && res.length > 0) {
          this.selectedAreaId.set(res[0].id);
          this.search();
        }
      },
      error: () => {
        this.loadingAreas.set(false);
        this.error.set('Unable to load Industrial Areas.');
      }
    });
  }

  search(): void {
    const areaId = this.selectedAreaId();
    if (!areaId) {
      this.error.set('Please select both a Regional Office and an Industrial Area.');
      return;
    }

    this.searching.set(true);
    this.error.set('');

    this.http.get<MidcAreaDetail>(`${this.baseUrl}/details/${areaId}`).subscribe({
      next: (res) => {
        this.areaDetail.set(res);
        this.searching.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.message ?? 'Could not fetch industrial area details.');
        this.searching.set(false);
      }
    });
  }
}
