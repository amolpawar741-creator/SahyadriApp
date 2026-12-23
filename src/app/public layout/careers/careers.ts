import { Component } from '@angular/core';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-careers',
  imports: [TPipe],
  template: `
  <section class="band">
    <img class="band-img" src="assets/images/login/midc-3.jpg" alt="" aria-hidden="true">
    <div class="wrap"><h1 class="h2 fw-bold mb-0">{{ 'Career' | t }}</h1></div>
  </section>

  <div class="wrap py-5">
    <p class="lead rise">{{ 'Want to work with us? Send your CV and we will contact you when a suitable role is open.' | t }}</p>

    <h2 class="h4 fw-bold mt-4 mb-3 sec-title">{{ 'Current openings' | t }}</h2>
    @for (o of openings; track o.title) {
      <div class="card shadow-sm card-edge mb-3 rise">
        <div class="card-body d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h3 class="h6 fw-bold mb-1">{{ o.title }}</h3>
            <div class="text-muted small mb-2">{{ o.location }} · {{ o.type }}</div>
            <p class="mb-0">{{ o.description }}</p>
          </div>
          <a class="btn btn-primary btn-sm px-3" [href]="applyLink(o.title)">{{ 'Apply by email' | t }}</a>
        </div>
      </div>
    } @empty {
      <div class="alert alert-light border empty rise">{{ 'There are no openings listed right now.' | t }}</div>
    }

    <div class="card shadow-sm card-edge mt-4 rise">
      <div class="card-body">
        <h2 class="h5 fw-bold">{{ 'How to apply' | t }}</h2>
        <p class="mb-2">{{ 'Email your CV with the role you are interested in to' | t }}
          <a [href]="applyLink('')">anees&#64;sahyadriworkforce.com</a>.</p>
        <p class="text-muted small mb-0">{{ 'Please include your name, mobile number and a short note about your experience.' | t }}</p>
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

    .sec-title::after { content: ""; display: block; width: 48px; height: 4px; margin-top: 10px; border-radius: 4px;
                        background: linear-gradient(90deg, #f4b83a, #ffd36b); }
    .card-edge { border: 0; border-left: 4px solid #f4b83a; border-radius: 14px; box-shadow: 0 8px 24px rgba(15,42,92,.10) !important;
                 transition: transform .2s ease, box-shadow .2s ease; }
    .card-edge:hover { transform: translateY(-3px); box-shadow: 0 16px 34px rgba(15,42,92,.16) !important; }
    .empty { border-radius: 14px; background: #fff; }

    .rise { animation: rise .8s ease both; }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .rise, .band .wrap { animation: none; } .card-edge { transition: none; } }
  `]
})
export class Careers {
  // Add roles here. Leave the list empty to show "no openings".
  // Example: { title: 'Business Development Executive', location: 'Pune', type: 'Full time', description: 'Short description of the role.' }
  openings: { title: string; location: string; type: string; description: string }[] = [];

  applyLink(role: string) {
    const subject = role ? `Application: ${role}` : 'Job application';
    return `mailto:anees@sahyadriworkforce.com?subject=${encodeURIComponent(subject)}`;
  }
}