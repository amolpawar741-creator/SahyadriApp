import { Component } from '@angular/core';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-careers',
  imports: [TPipe],
  template: `
  <section class="band"><div class="wrap"><h1 class="h2 fw-bold mb-0">{{ 'Career' | t }}</h1></div></section>

  <div class="wrap py-5">
    <p class="lead">{{ 'Want to work with us? Send your CV and we will contact you when a suitable role is open.' | t }}</p>

    <h2 class="h4 fw-bold mt-4 mb-3">{{ 'Current openings' | t }}</h2>
    @for (o of openings; track o.title) {
      <div class="card shadow-sm card-edge mb-3">
        <div class="card-body d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <h3 class="h6 fw-bold mb-1">{{ o.title }}</h3>
            <div class="text-muted small mb-2">{{ o.location }} · {{ o.type }}</div>
            <p class="mb-0">{{ o.description }}</p>
          </div>
          <a class="btn btn-primary btn-sm" [href]="applyLink(o.title)">{{ 'Apply by email' | t }}</a>
        </div>
      </div>
    } @empty {
      <div class="alert alert-light border">{{ 'There are no openings listed right now.' | t }}</div>
    }

    <div class="card shadow-sm card-edge mt-4">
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
    .band { background: #0f2a5c; color: #fff; padding: 32px 0; }
    .card-edge { border-left: 4px solid #0d6efd; }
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