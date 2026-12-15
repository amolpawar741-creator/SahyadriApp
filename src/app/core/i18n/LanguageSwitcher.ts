import { Component, inject, input } from '@angular/core';
import { I18n } from './i18n';

// <app-language-switcher />              -> inline (put it in a header)
// <app-language-switcher [floating]="true" />  -> fixed at the bottom-right of every page
@Component({
  selector: 'app-language-switcher',
  template: `
    <div class="btn-group btn-group-sm bg-white rounded shadow-sm" role="group" aria-label="Language"
      [style.position]="floating() ? 'fixed' : null"
      [style.bottom.px]="floating() ? 16 : null"
      [style.right.px]="floating() ? 16 : null"
      [style.z-index]="floating() ? 2000 : null">
      <button type="button" class="btn" [class.btn-dark]="i18n.lang() === 'en'" [class.btn-outline-dark]="i18n.lang() !== 'en'"
        (click)="i18n.set('en')">EN</button>
      <button type="button" class="btn" [class.btn-dark]="i18n.lang() === 'mr'" [class.btn-outline-dark]="i18n.lang() !== 'mr'"
        (click)="i18n.set('mr')">मराठी</button>
    </div>`
})
export class LanguageSwitcher {
  i18n = inject(I18n);
  floating = input(false);
}