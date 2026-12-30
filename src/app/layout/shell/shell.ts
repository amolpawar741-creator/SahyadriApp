import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../../core/service/auth';
import { Api } from '../../core/service/api';
import { API_URL } from '../../core/env/env';
import { LanguageSwitcher } from '../../core/i18n/LanguageSwitcher';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LanguageSwitcher, TPipe],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell implements OnInit {
  auth = inject(Auth);
  private api = inject(Api);

  menuOpen = signal(false);
  profileMenuOpen = signal(false);

  private apiOrigin = API_URL.replace(/\/api\/?$/, '');

  displayName = signal<string>('');
  agentPhoto = signal<string | null>(null);
  agentEmail = signal<string>('');

  // adminOnly links are hidden from agents (the routes are also protected by adminOnlyGuard)
  private links = [
    { to: '/dashboard',   text: 'Dashboard',               icon: 'speedometer2',       adminOnly: true  },
    { to: '/customers',   text: 'Customers',               icon: 'people',             adminOnly: false },
    { to: '/agents',      text: 'Regional Officer',        icon: 'person-badge',       adminOnly: true  },
    { to: '/followups',   text: 'Follow-ups',              icon: 'telephone-outbound', adminOnly: true  },
    { to: '/quotations',  text: 'Quotations / MOU',        icon: 'file-earmark-text',  adminOnly: false },
    { to: '/plots',       text: 'Industrial Area & Plots', icon: 'geo-alt',            adminOnly: true  },
    { to: '/plot-export', text: 'Download Plot Details',     icon: 'file-earmark-excel', adminOnly: false },
    { to: '/midc-sync',   text: 'Sync Industries',         icon: 'geo-alt',            adminOnly: true  }
  ];

  visibleLinks = computed(() => this.links.filter(l => !l.adminOnly || this.auth.isAdmin()));
  roleLabel = computed(() => this.auth.isAgent() ? 'RO' : 'Company Admin');
  currentName = computed(() => this.displayName() || this.auth.name() || '');
  initial = computed(() => (this.currentName() || 'A').toString().charAt(0).toUpperCase());

  photoSrc(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return `${this.apiOrigin}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  toggleProfileMenu() {
    this.profileMenuOpen.update(v => !v);
  }

  closeProfileMenu() {
    this.profileMenuOpen.set(false);
  }

  ngOnInit() {
    this.displayName.set(this.auth.name() || '');
    if (this.auth.isAgent()) {
      this.agentPhoto.set(this.photoSrc(localStorage.getItem('agentPhoto')));
      this.agentEmail.set(localStorage.getItem('agentEmail') || '');

      this.api.get<any>('agent-profile').subscribe({
        next: p => {
          if (p?.name) this.displayName.set(p.name);
          const resolved = this.photoSrc(p?.photoUrl);
          this.agentPhoto.set(resolved);
          this.agentEmail.set(p?.email || '');

          if (resolved) localStorage.setItem('agentPhoto', resolved);
          else localStorage.removeItem('agentPhoto');

          if (p?.email) localStorage.setItem('agentEmail', p.email);
          else localStorage.removeItem('agentEmail');
        },
        error: () => { /* keep fallback */ }
      });

      window.addEventListener('profile-updated', () => {
        const updatedName = localStorage.getItem('name');
        if (updatedName) this.displayName.set(updatedName);
        this.agentPhoto.set(this.photoSrc(localStorage.getItem('agentPhoto')));
        this.agentEmail.set(localStorage.getItem('agentEmail') || '');
      });
    }
  }
}
