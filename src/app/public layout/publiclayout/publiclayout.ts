import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LanguageSwitcher } from '../../core/i18n/LanguageSwitcher';
import { TPipe } from '../../core/pipes/t-pipe';

// Header + footer shared by the public pages: Home, About us, MIDC Rates, Career, Contact us and Login
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LanguageSwitcher, TPipe],
  template: `
  <div class="pub-shell">
    <header class="pub-header">
      <div class="pub-bar">
        <a class="pub-brand" routerLink="/home" (click)="open.set(false)">
          <span class="pub-logo">SWF</span>
          <span class="pub-name">SAHYADRI CRM</span>
        </a>

        <nav class="pub-nav" [class.open]="open()" aria-label="Main">
          @for (l of links; track l.to) {
            <a class="pub-link" [routerLink]="l.to" routerLinkActive="on" (click)="open.set(false)">{{ l.text | t }}</a>
          }
        </nav>

        <div class="pub-actions">
          <app-language-switcher />
          <a class="btn btn-primary btn-sm px-3" routerLink="/login" routerLinkActive="active" (click)="open.set(false)">
            <i class="bi bi-box-arrow-in-right me-1"></i>{{ 'Login' | t }}
          </a>
          <button class="btn btn-outline-secondary btn-sm pub-toggle" type="button"
                  (click)="open.set(!open())" [attr.aria-expanded]="open()" [attr.aria-label]="'Toggle menu' | t">
            <i class="bi bi-list fs-5"></i>
          </button>
        </div>
      </div>
    </header>

    <main class="pub-main"><router-outlet /></main>

    <footer class="pub-footer">
      <div class="pub-foot-inner">
        <div>
          <strong>Sahyadri Workforce Private Limited</strong><br>
          <!-- Flat No. 06, Mitika Apartment, Tapkir Chowk, Kalewadi, Pune – 411017 -->
        </div>
        <div class="text-md-end">
          <a href="mailto:anees@sahyadriworkforce.com">anees@sahyadriworkforce.com</a><br>
          <!-- <a href="tel:+919067107666">9067107666</a> -->
        </div>
      </div>
    </footer>
  </div>`,
  styles: [`
    :host { display: block; }
    .pub-shell { min-height: 100vh; display: flex; flex-direction: column; background: linear-gradient(180deg, #f4f6fb, #eef2f9); }

    /* header: white glass bar, 64px high (the login page relies on this height) */
    .pub-header { position: sticky; top: 0; z-index: 1030; background: rgba(255,255,255,.92);
                  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
                  border-bottom: 1px solid #e3e8f1; box-shadow: 0 2px 14px rgba(15,42,92,.06); }
    .pub-bar { max-width: 1200px; margin: 0 auto; height: 64px; padding: 0 20px; display: flex; align-items: center; gap: 24px; }
    .pub-brand { display: flex; align-items: center; gap: 10px; text-decoration: none; }
    .pub-logo { height: 36px; min-width: 46px; padding: 0 10px; border-radius: 9px; display: inline-grid; place-items: center;
                background: linear-gradient(135deg, #2568e8, #1649b2); color: #fff; font-weight: 800; letter-spacing: 1px;
                box-shadow: 0 4px 12px rgba(31,95,214,.35); }
    .pub-name { font-weight: 800; letter-spacing: .6px; color: #0f2a5c; white-space: nowrap; }
    .pub-nav { display: flex; gap: 4px; margin-left: 12px; }
    .pub-link { position: relative; padding: 8px 14px; border-radius: 8px; color: #3b4863; text-decoration: none;
                font-weight: 500; font-size: 15px; transition: background .2s, color .2s; white-space: nowrap; }
    .pub-link:hover { background: #eef2fa; color: #0f2a5c; }
    .pub-link.on { color: #0f2a5c; background: #fff7e0; font-weight: 600; box-shadow: inset 0 -3px 0 #f4b83a; }
    .pub-actions { margin-left: auto; display: flex; align-items: center; gap: 12px; }
    .pub-toggle { display: none; }
    .pub-main { flex: 1; }

    /* footer: dark blue with a gold line on top */
    .pub-footer { background: #0a1e44; color: #c9d6f2; font-size: 13px; border-top: 3px solid #f4b83a; }
    .pub-footer a { color: #ffd36b; text-decoration: none; }
    .pub-footer a:hover { text-decoration: underline; }
    .pub-foot-inner { max-width: 1200px; margin: 0 auto; padding: 22px 20px; display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }

    @media (max-width: 991.98px) {
      .pub-toggle { display: inline-block; }
      .pub-nav { display: none; position: absolute; top: 64px; left: 0; right: 0; flex-direction: column; margin: 0;
                 background: #fff; border-bottom: 1px solid #dfe4ec; padding: 8px 16px 12px; box-shadow: 0 8px 16px rgba(15,42,92,.08); }
      .pub-nav.open { display: flex; }
      .pub-name { display: none; }
    }
  `]
})
export class PublicLayout {
  open = signal(false);
  links = [
    { to: '/home', text: 'Home' },
    { to: '/about', text: 'About us' },
    { to: '/midc-rates', text: 'MIDC Rates' },
     { to: '/midc-map', text: 'MIDC Map' },
    { to: '/careers', text: 'Career' },
    { to: '/contact', text: 'Contact us' },
  ];
}
