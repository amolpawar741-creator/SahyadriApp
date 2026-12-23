import { TestBed } from '@angular/core/testing';
import { CanActivateFn } from '@angular/router';

import { agentOnlyGuardGuard } from './agent-only-guard-guard';

describe('agentOnlyGuardGuard', () => {
  const executeGuard: CanActivateFn = (...guardParameters) => 
      TestBed.runInInjectionContext(() => agentOnlyGuardGuard(...guardParameters));

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('should be created', () => {
    expect(executeGuard).toBeTruthy();
  });
});
