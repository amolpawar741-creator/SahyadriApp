import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, TPipe],
  template: `
  <section class="band"><div class="wrap"><h1 class="h2 fw-bold mb-0">{{ 'Contact us' | t }}</h1></div></section>

  <div class="wrap py-5">
    <div class="row g-4">
      <div class="col-12 col-lg-5">
        <div class="card shadow-sm card-edge h-100">
          <div class="card-body">
            <h2 class="h5 fw-bold mb-3">Sahyadri Workforce Private Limited</h2>
            <p><i class="bi bi-geo-alt me-2 text-primary"></i>Flat No. 06, Mitika Apartment, Tapkir Chowk, Kalewadi, Pune – 411017</p>
            <p><i class="bi bi-envelope me-2 text-primary"></i><a href="mailto:anees@sahyadriworkforce.com">anees&#64;sahyadriworkforce.com</a></p>
            <p class="mb-0"><i class="bi bi-telephone me-2 text-primary"></i><a href="tel:+919067107666">9067107666</a></p>
          </div>
        </div>
      </div>

      <div class="col-12 col-lg-7">
        <form class="card shadow-sm card-edge" [formGroup]="f" (ngSubmit)="send()" novalidate>
          <div class="card-body">
            <h2 class="h5 fw-bold mb-3">{{ 'Send us a message' | t }}</h2>
            <div class="row g-3">
              <div class="col-12 col-md-6">
                <label class="form-label" for="cn">{{ 'Name' | t }} <span class="text-danger">*</span></label>
                <input id="cn" class="form-control" formControlName="name" [class.is-invalid]="bad('name')">
              </div>
              <div class="col-12 col-md-6">
                <label class="form-label" for="cm">{{ 'Mobile' | t }} <span class="text-danger">*</span></label>
                <input id="cm" class="form-control" formControlName="mobile" inputmode="numeric" [class.is-invalid]="bad('mobile')">
                @if (bad('mobile')) { <div class="invalid-feedback">{{ 'Enter a valid 10-digit mobile number' | t }}</div> }
              </div>
              <div class="col-12">
                <label class="form-label" for="ce">{{ 'Email' | t }}</label>
                <input id="ce" type="email" class="form-control" formControlName="email" [class.is-invalid]="bad('email')">
              </div>
              <div class="col-12">
                <label class="form-label" for="cg">{{ 'Message' | t }} <span class="text-danger">*</span></label>
                <textarea id="cg" rows="4" class="form-control" formControlName="message" [class.is-invalid]="bad('message')"></textarea>
              </div>
            </div>
            <button class="btn btn-primary mt-3 px-4" type="submit">{{ 'Send message' | t }}</button>
            @if (sent()) {
              <div class="form-text mt-2">{{ 'Your email app should open with the message ready to send.' | t }}</div>
            }
          </div>
        </form>
      </div>
    </div>
  </div>`,
  styles: [`
    .wrap { max-width: 1200px; margin: 0 auto; padding-left: 20px; padding-right: 20px; }
    .band { background: #0f2a5c; color: #fff; padding: 32px 0; }
    .card-edge { border-left: 4px solid #0d6efd; }
  `]
})
export class Contact {
  private fb = inject(FormBuilder);
  sent = signal(false);
  private tried = signal(false);

  f = this.fb.nonNullable.group({
    name: ['', Validators.required],
    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', Validators.email],
    message: ['', Validators.required],
  });

  bad(k: 'name' | 'mobile' | 'email' | 'message') {
    const c = this.f.controls[k];
    return c.invalid && (c.touched || this.tried());
  }

  // opens the visitor's email app with the message filled in (no server needed)
  send() {
    this.tried.set(true);
    if (this.f.invalid) { this.f.markAllAsTouched(); return; }
    const v = this.f.getRawValue();
    const body = `Name: ${v.name}\nMobile: ${v.mobile}\nEmail: ${v.email}\n\n${v.message}`;
    window.location.href = `mailto:anees@sahyadriworkforce.com?subject=${encodeURIComponent('Website enquiry from ' + v.name)}&body=${encodeURIComponent(body)}`;
    this.sent.set(true);
  }
}