import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-home',
  imports: [RouterLink, TPipe],
  template: `
  <section class="hero">
    <!-- same MIDC photos as the login page (src/assets/images/login/midc-1.jpg ... midc-4.jpg) -->
    <div class="hero-slides" aria-hidden="true">
      <img src="assets/images/login/midc-1.jpg" alt="">
      <img src="assets/images/login/midc-2.jpg" alt="">
      <img src="assets/images/login/midc-3.jpg" alt="">
      <img src="assets/images/login/midc-4.jpg" alt="">
    </div>
    <div class="hero-shade" aria-hidden="true"></div>

    <div class="wrap hero-inner">
      <h1>{{ 'MIDC industrial plot consultancy and facilitation' | t }}</h1>
      <p class="lead">{{ 'We guide businesses through the MIDC / MILAAP process, from identifying the right plot to application, offer and allotment.' | t }}</p>
      <div class="d-flex flex-wrap gap-2">
        <a class="btn btn-light btn-lg" routerLink="/contact">{{ 'Contact us' | t }}</a>
        <a class="btn btn-outline-light btn-lg" routerLink="/about">{{ 'About us' | t }}</a>
      </div>
    </div>
  </section>

  <section class="wrap py-5">
    <h2 class="h3 fw-bold mb-4 sec-title">{{ 'What we do' | t }}</h2>
    <div class="row g-3">
      @for (s of services; track s.title; let i = $index) {
        <div class="col-12 col-md-6 col-lg-3">
          <div class="card h-100 svc" [style.animation-delay.ms]="i * 90">
            <div class="card-body">
              <span class="svc-icon"><i class="bi" [class]="'bi-' + s.icon"></i></span>
              <h3 class="h6 fw-bold mt-3">{{ s.title | t }}</h3>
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

    /* ---------- hero with slowly changing MIDC photos ---------- */
    .hero { position: relative; overflow: hidden; color: #fff; display: flex; align-items: center;
            min-height: min(78vh, 620px); background: #0b2150; }
    .hero-slides { position: absolute; inset: 0; }
    .hero-slides img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0;
                       filter: brightness(1.1) saturate(1.1) contrast(1.05); animation: bgFade 24s infinite; }
    .hero-slides img:nth-child(1) { animation-delay: 0s; }
    .hero-slides img:nth-child(2) { animation-delay: 6s; }
    .hero-slides img:nth-child(3) { animation-delay: 12s; }
    .hero-slides img:nth-child(4) { animation-delay: 18s; }
    @keyframes bgFade {
      0% { opacity: 0; transform: scale(1); } 6% { opacity: 1; } 25% { opacity: 1; }
      31% { opacity: 0; transform: scale(1.08); } 100% { opacity: 0; transform: scale(1.08); }
    }
    .hero-shade { position: absolute; inset: 0;
                  background: linear-gradient(90deg, rgba(7,22,58,.86) 0%, rgba(7,22,58,.58) 50%, rgba(7,22,58,.25) 100%),
                              linear-gradient(0deg, rgba(7,22,58,.55) 0%, rgba(7,22,58,0) 35%); }
    .hero-inner { position: relative; width: 100%; padding-top: 72px; padding-bottom: 72px; animation: rise .9s ease both; }
    .hero h1 { font-weight: 800; max-width: 760px; text-shadow: 0 2px 14px rgba(0,0,0,.5); }
    .hero h1::before { content: ""; display: block; width: 64px; height: 5px; margin-bottom: 20px; border-radius: 5px;
                       background: linear-gradient(90deg, #f4b83a, #ffd36b); }
    .hero .lead { color: #fff; max-width: 680px; margin: 16px 0 28px; text-shadow: 0 2px 10px rgba(0,0,0,.5); }
    .hero .btn { border-radius: 999px; padding-left: 28px; padding-right: 28px; font-weight: 600;
                 transition: transform .15s ease, box-shadow .15s ease; }
    .hero .btn:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(0,0,0,.3); }

    /* ---------- service cards ---------- */
    .sec-title::after { content: ""; display: block; width: 48px; height: 4px; margin-top: 10px; border-radius: 4px;
                        background: linear-gradient(90deg, #f4b83a, #ffd36b); }
    .svc { border: 0; border-top: 4px solid #f4b83a; border-radius: 14px; background: #fff;
           box-shadow: 0 6px 20px rgba(15,42,92,.08); transition: transform .2s ease, box-shadow .2s ease;
           animation: rise .7s ease both; }
    .svc:hover { transform: translateY(-5px); box-shadow: 0 16px 34px rgba(15,42,92,.16); }
    .svc-icon { width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; font-size: 1.5rem;
                color: #0f2a5c; background: linear-gradient(135deg, #ffe7a8, #ffd36b); }

    @keyframes rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
    @media (max-width: 575.98px) { .hero { min-height: 460px; } .hero-inner { padding-top: 48px; padding-bottom: 48px; } }
    @media (prefers-reduced-motion: reduce) {
      .hero-slides img { animation: none; } .hero-slides img:first-child { opacity: 1; }
      .hero-inner, .svc { animation: none; } .svc, .hero .btn { transition: none; }
    }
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