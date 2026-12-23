import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule, TPipe],
  template: `
  <section class="band">
    <img class="band-img" src="assets/images/login/midc-4.jpg" alt="" aria-hidden="true">
    <div class="wrap"><h1 class="h2 fw-bold mb-0">{{ 'Contact us' | t }}</h1></div>
  </section>

  <div class="wrap py-5">
    <div class="row g-4">
      <div class="col-12 col-lg-5 rise">
        <div class="card shadow-sm card-edge h-100">
          <div class="card-body">
            <h2 class="h5 fw-bold mb-4">Sahyadri Workforce Private Limited</h2>

            <!-- <p class="info"><span class="ico"><i class="bi bi-geo-alt"></i></span><span>Flat No. 06, Mitika Apartment, Tapkir Chowk, Kalewadi, Pune – 411017</span></p> -->
            <p class="info"><span class="ico"><i class="bi bi-envelope"></i></span>
            <span><a href="mailto:anees@sahyadriworkforce.com">anees&#64;sahyadriworkforce.com</a></span></p>
            <!-- <p class="info mb-0"><span class="ico"><i class="bi bi-telephone"></i></span>
            <span><a href="tel:+919067107666">9067107666</a>
          </span></p> -->
          </div>
        </div>
      </div>

      <div class="col-12 col-lg-7 rise late">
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

    /* contact details with icon tiles */
    .info { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 18px; }
    .info a { color: #0f2a5c; font-weight: 500; text-decoration: none; }
    .info a:hover { text-decoration: underline; }
    .ico { flex: 0 0 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; font-size: 1.1rem;
           color: #0f2a5c; background: linear-gradient(135deg, #ffe7a8, #ffd36b); }

    /* form */
    .form-control { border-radius: 10px; padding: 10px 14px; border-color: #d5dbe6; transition: border-color .2s, box-shadow .2s; }
    .form-control:focus { border-color: #2568e8; box-shadow: 0 0 0 4px rgba(37,104,232,.12); }

    .rise { animation: rise .8s ease both; } .late { animation-delay: .15s; }
    @keyframes rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .rise, .band .wrap { animation: none; } .form-control { transition: none; } }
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