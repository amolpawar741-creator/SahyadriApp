import { Injectable, signal } from '@angular/core';
import { MR } from './Translations mr';

export type Lang = 'en' | 'mr';

const MR_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
const EN_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
};

@Injectable({ providedIn: 'root' })
export class I18n {
  lang = signal<Lang>(this.saved());
  private observer?: MutationObserver;

  constructor() {
    this.startObserver();
    this.apply(this.lang());
  }

  set(l: Lang) {
    this.lang.set(l);
    try { localStorage.setItem('lang', l); } catch { /* private mode: not remembered */ }
    this.apply(l);
  }

  /** Translates an English text and converts digits when Marathi is active. */
  t(text: string | number | null | undefined): string {
    if (text === null || text === undefined) return '';
    const str = String(text);
    if (this.lang() !== 'mr') return str;
    const translated = MR[str] ?? MR[str.replace(/([a-z])([A-Z])/g, '$1 $2')] ?? str;
    return this.toMarathiDigits(translated);
  }

  toMarathiDigits(val: string): string {
    return val.replace(/\d/g, d => MR_DIGITS[+d]);
  }

  toEnglishDigits(val: string): string {
    return val.replace(/[०-९]/g, d => EN_DIGITS[d] ?? d);
  }

  private saved(): Lang {
    try { return localStorage.getItem('lang') === 'mr' ? 'mr' : 'en'; } catch { return 'en'; }
  }

  private apply(l: Lang) {
    document.documentElement.lang = l;
    this.convertDomDigits(l === 'mr');
  }

  private startObserver() {
    if (typeof document === 'undefined') return;
    this.observer = new MutationObserver(() => {
      if (this.lang() === 'mr') this.convertDomDigits(true);
    });
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  private convertDomDigits(toMarathi: boolean) {
    if (typeof document === 'undefined' || !document.body) return;
    this.observer?.disconnect();

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node: Text | null;
    while ((node = walker.nextNode() as Text | null)) {
      const tag = node.parentElement?.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'OPTION') {
        continue;
      }
      const current = node.nodeValue ?? '';
      const updated = toMarathi ? this.toMarathiDigits(current) : this.toEnglishDigits(current);
      if (current !== updated) node.nodeValue = updated;
    }

    this.observer?.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
}
