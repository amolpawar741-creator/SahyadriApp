import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth-guard';
import { adminOnlyGuard } from './core/guards/role-guard';
import { agentOnlyGuard } from './core/guards/agent-only-guard-guard';

// Agents can open: customers (list / new / edit / detail), quotations, and their own My day + Follow-ups.
// Everything marked adminOnlyGuard redirects agents to /customers.
// Everything marked agentOnlyGuard redirects admins to /dashboard.
//
// Structure assumed (Angular 20 CLI): pages/<name>/<name>.ts  exporting class <Name>
export const routes: Routes = [
  // ---- Public Pages ----
  {
    path: '',
    loadComponent: () => import('./public layout/publiclayout/publiclayout').then(m => m.PublicLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      { path: 'home',    loadComponent: () => import('./public layout/home/home').then(m => m.Home) },
      { path: 'about',   loadComponent: () => import('./public layout/about/about').then(m => m.About) },
      
  { path: 'midc-map',   loadComponent: () => import('./public layout/midc-map-explorer/midc-map-explorer').then(m => m.MidcMapExplorer) },

      { path: 'midc-rates', loadComponent: () => import('./public layout/midc-rates/midc-rates').then(m => m.MidcRates) },
      { path: 'careers', loadComponent: () => import('./public layout/careers/careers').then(m => m.Careers) },
      { path: 'contact', loadComponent: () => import('./public layout/contact/contact').then(m => m.Contact) },  
      { path: 'login',   loadComponent: () => import('./pages/login/login').then(m => m.Login) },
    ]
  },

  // ---- Protected App Pages (Admin & Agents) ----
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell').then(m => m.Shell),
    children: [
      // ---- admin only ----
      { path: 'dashboard', canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/dashboard/dashboard').then(m => m.Dashboard) },
      { path: 'agents',    canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/agents/agents').then(m => m.Agents) },
      { path: 'followups', canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/follow-ups/follow-ups').then(m => m.FollowUps) },
      { path: 'plots',     canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/plots/plots').then(m => m.Plots) },
      { path: 'midc-sync', canActivate: [adminOnlyGuard], loadComponent: () => import('./pages/midc-sync/midc-sync').then(m => m.MidcSync) },

      // ---- agent (RO) only ----
      { path: 'my-day',    canActivate: [agentOnlyGuard], loadComponent: () => import('./pages/my-day/MyDay').then(m => m.MyDay) },
      { path: 'follow-ups', canActivate: [agentOnlyGuard], loadComponent: () => import('./pages/customer-followups/customer-followups').then(m => m.CustomerFollowups) },

      // ---- admin + agent ----
      { path: 'customers',          loadComponent: () => import('./pages/customers/customers').then(m => m.Customers) },
      { path: 'customers/new',      loadComponent: () => import('./pages/customer-form/customer-form').then(m => m.CustomerForm) },
      { path: 'customers/:id/edit', loadComponent: () => import('./pages/customer-form/customer-form').then(m => m.CustomerForm) },
      { path: 'customers/:id',      loadComponent: () => import('./pages/customer-detail/customer-detail').then(m => m.CustomerDetail) },
      { path: 'quotations',         loadComponent: () => import('./pages/quotations/quotations').then(m => m.Quotations) },
      { path: 'plot-export',loadComponent: () =>import('./pages/plot-export/plot-export').then(m => m.PlotExport)},
      {
  path: 'profile',
  loadComponent: () => import('./pages/agent-profile/agent-profile').then(m => m.AgentProfile)
}

    ]
  },

  { path: '**', redirectTo: 'home' }
];