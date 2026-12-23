import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../service/auth';

// Only RO / agent logins can open the route. An admin is sent back to the dashboard.
export const agentOnlyGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  return auth.isAgent() ? true : router.createUrlTree(['/dashboard']);
};