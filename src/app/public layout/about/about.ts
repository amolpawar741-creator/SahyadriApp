import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-about',
  imports: [RouterLink, TPipe],
  template: `
  <section class="band">
    <img class="band-img" src="assets/images/login/midc-2.jpg" alt="" aria-hidden="true">
    <div class="wrap"><h1 class="h2 fw-bold mb-0">{{ 'About us' | t }}</h1></div>
  </section>

  <div class="wrap py-5">
    <div class="row g-4">
      <div class="col-12 col-lg-7 rise">
        <h2 class="h4 fw-bold">{{ 'Who we are' | t }}</h2>
        <p>{{ 'Sahyadri Workforce Private Limited is a consultancy based in Pune. We help businesses obtain industrial plots from MIDC by guiding them through the MIDC / MILAAP process.' | t }}</p>
        <p>{{ 'We act as a consultant and facilitator. We do not sell MIDC land, and we are not part of MIDC. Eligibility, allotment, rate, approval and possession are decided by the competent MIDC authority.' | t }}</p>

        <h2 class="h4 fw-bold mt-4">{{ 'How we work' | t }}</h2>
        <ol class="steps">
          @for (s of steps; track s) { <li>{{ s | t }}</li> }
        </ol>
      </div>

      <div class="col-12 col-lg-5 rise late">
        <div class="card shadow-sm card-edge">
          <div class="card-body">
            <h2 class="h5 fw-bold">{{ 'Our services' | t }}</h2>
            <ul class="tick mb-0">
              @for (s of services; track s) { <li>{{ s | t }}</li> }
            </ul>
          </div>
        </div>
        <a class="btn btn-primary mt-3 px-4" routerLink="/contact">{{ 'Talk to us' | t }}</a>
      </div>
    </div>
  </div>`,
  styles: [`
    .wrap { max-width: 1200px; margin: 0 auto; padding-left: 20px; padding-right: 20px; }

    /* photo banner */
    .band { position: relative; overflow: hidden; color: #fff; padding: 56px 0; background: #0f2a5c; }
    .band-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: brightness(1.1) saturate(1.1); }
    .band::after { content: ""; position: absolute; inset: 0;
                   background: linear-gradient(90deg, rgba(7,22,58,.88), rgba(7,22,58,.58) 60%, rgba(7,22,58,.35)); }
    .band .wrap { position: relative; z-index: 1; animation: rise .7s ease both; }
    .band h1 { text-shadow: 0 2px 12px rgba(0,0,0,.5); }
    .band h1::before { content: ""; display: block; width: 56px; height: 4px; margin-bottom: 14px; border-radius: 4px;
                       background: linear-gradient(90deg, #f4b83a, #ffd36b); }

    .card-edge { border: 0; border-left: 4px solid #f4b83a; border-radius: 14px; box-shadow: 0 8px 24px rgba(15,42,92,.10) !important; }

    /* numbered steps */
    .steps { list-style: none; padding: 0; counter-reset: s; }
    .steps li { counter-increment: s; position: relative; margin-bottom: 12px; padding: 14px 16px 14px 64px;
                background: #fff; border-radius: 12px; box-shadow: 0 4px 14px rgba(15,42,92,.07); }
    .steps li::before { content: counter(s); position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
                        width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
                        font-weight: 700; color: #1b1400; background: linear-gradient(135deg, #ffcf55, #e39a00); }

    /* services with gold ticks */
    .tick { list-style: none; padding: 0; }
    .tick li { position: relative; padding: 8px 0 8px 30px; border-bottom: 1px dashed #e3e8f1; }
    .tick li:last-child { border-bottom: 0; }
    .tick li::before { content: "✓"; position: absolute; left: 0; top: 8px; width: 20px; height: 20px; border-radius: 50%;
                       display: grid; place-items: center; font-size: 12px; font-weight: 700; color: #1b1400; background: #ffd36b; }

    .rise { animation: rise .8s ease both; } .late { animation-delay: .15s; }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .rise, .band .wrap { animation: none; } }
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