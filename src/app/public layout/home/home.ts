import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-home',
  imports: [RouterLink, TPipe],
  template: `
  <section class="hero">
    <div class="wrap">
      <h1>{{ 'MIDC industrial plot consultancy and facilitation' | t }}</h1>
      <p class="lead">{{ 'We guide businesses through the MIDC / MILAAP process, from identifying the right plot to application, offer and allotment.' | t }}</p>
      <div class="d-flex flex-wrap gap-2">
        <a class="btn btn-light btn-lg" routerLink="/contact">{{ 'Contact us' | t }}</a>
        <a class="btn btn-outline-light btn-lg" routerLink="/about">{{ 'About us' | t }}</a>
      </div>
    </div>
  </section>

  <section class="wrap py-5">
    <h2 class="h3 fw-bold mb-4">{{ 'What we do' | t }}</h2>
    <div class="row g-3">
      @for (s of services; track s.title) {
        <div class="col-12 col-md-6 col-lg-3">
          <div class="card h-100 shadow-sm svc">
            <div class="card-body">
              <i class="bi fs-3" [class]="'bi-' + s.icon"></i>
              <h3 class="h6 fw-bold mt-2">{{ s.title | t }}</h3>
              <p class="text-muted small mb-0">{{ s.text | t }}</p>
            </div>
          </div>
        </div>
      }
    </div>
    <p class="text-muted small mt-4 mb-0">
      {{ 'Sahyadri Workforce Private Limited acts as a consultant and facilitator. Final decisions on eligibility, allotment, rate and possession remain with MIDC.' | t }}
    </p>
  </section>`,
  styles: [`
    .wrap { max-width: 1200px; margin: 0 auto; padding-left: 20px; padding-right: 20px; }
    .hero { background: linear-gradient(160deg, #0f2a5c, #0a1e44 70%); color: #fff; padding: 72px 0; }
    .hero h1 { font-weight: 800; max-width: 760px; }
    .hero .lead { color: #c9d6f2; max-width: 680px; margin: 16px 0 28px; }
    .svc { border-left: 4px solid #0d6efd; }
    .svc i { color: #0d6efd; }
  `]
})
export class Home {
  services = [
    { icon: 'geo-alt', title: 'Plot identification', text: 'Preliminary discussion and coordination about the MIDC plot that suits your project.' },
    { icon: 'file-earmark-text', title: 'Application and documents', text: 'Guidance on the MIDC / MILAAP application, with a checklist and help compiling documents.' },
    { icon: 'clipboard-check', title: 'LAC, offer and allotment', text: 'Follow-up and coordination at the LAC, offer and allotment stages.' },
    { icon: 'journal-text', title: 'Project profile and DPR', text: 'Guidance on project profile and DPR related documents, wherever required.' },
  ];
}