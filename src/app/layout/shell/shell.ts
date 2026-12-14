import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Auth } from '../../core/service/auth';


@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
auth = inject(Auth);
  menuOpen = signal(false);

  // adminOnly links are hidden from agents (the routes are also protected by adminOnlyGuard)
  private links = [
    { to: '/dashboard',  text: 'Dashboard',    icon: 'speedometer2',       adminOnly: true  },
    { to: '/customers',  text: 'Customers',    icon: 'people',             adminOnly: false },
    { to: '/agents',     text: 'Regional Officer',       icon: 'person-badge',       adminOnly: true  },
    { to: '/followups',  text: 'Follow-ups',   icon: 'telephone-outbound', adminOnly: true  },
    { to: '/quotations', text: 'Quotations / MOU',   icon: 'file-earmark-text',  adminOnly: false },
    { to: '/plots',      text: 'MIDC & Plots', icon: 'geo-alt',            adminOnly: true  },
    { to: '/midc-sync',      text: 'Sync MIDC', icon: 'geo-alt',            adminOnly: true  }]
    

  visibleLinks = computed(() => this.links.filter(l => !l.adminOnly || this.auth.isAdmin()));
  roleLabel = computed(() => this.auth.isAgent() ? 'Agent' : 'Company Admin');
  initial = computed(() => (this.auth.name() || 'A').toString().charAt(0).toUpperCase());
}
