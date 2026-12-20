import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-about',
  imports: [RouterLink, TPipe],
  template: `
  <section class="band"><div class="wrap"><h1 class="h2 fw-bold mb-0">{{ 'About us' | t }}</h1></div></section>

  <div class="wrap py-5">
    <div class="row g-4">
      <div class="col-12 col-lg-7">
        <h2 class="h4 fw-bold">{{ 'Who we are' | t }}</h2>
        <p>{{ 'Sahyadri Workforce Private Limited is a consultancy based in Pune. We help businesses obtain industrial plots from MIDC by guiding them through the MIDC / MILAAP process.' | t }}</p>
        <p>{{ 'We act as a consultant and facilitator. We do not sell MIDC land, and we are not part of MIDC. Eligibility, allotment, rate, approval and possession are decided by the competent MIDC authority.' | t }}</p>

        <h2 class="h4 fw-bold mt-4">{{ 'How we work' | t }}</h2>
        <ol class="steps">
          @for (s of steps; track s) { <li>{{ s | t }}</li> }
        </ol>
      </div>

      <div class="col-12 col-lg-5">
        <div class="card shadow-sm card-edge">
          <div class="card-body">
            <h2 class="h5 fw-bold">{{ 'Our services' | t }}</h2>
            <ul class="mb-0">
              @for (s of services; track s) { <li>{{ s | t }}</li> }
            </ul>
          </div>
        </div>
        <a class="btn btn-primary mt-3" routerLink="/contact">{{ 'Talk to us' | t }}</a>
      </div>
    </div>
  </div>`,
  styles: [`
    .wrap { max-width: 1200px; margin: 0 auto; padding-left: 20px; padding-right: 20px; }
    .band { background: #0f2a5c; color: #fff; padding: 32px 0; }
    .card-edge { border-left: 4px solid #0d6efd; }
    .steps li { margin-bottom: 8px; }
  `]
})
export class About {
  steps = [
    'Understand your requirement: plot size, location and the nature of your project.',
    'Identify a suitable MIDC plot and explain the rate and process.',
    'Prepare the documents and coordinate the MIDC / MILAAP application.',
    'Follow up at the LAC, offer and allotment stages until possession.',
  ];
  services = [
    'Preliminary discussion about the identified MIDC plot',
    'MIDC / MILAAP application guidance',
    'Documentation checklist and help compiling documents',
    'Project profile / DPR related guidance',
    'Follow-up on LAC, offer and allotment',
    'Help in understanding MIDC communications',
  ];
}