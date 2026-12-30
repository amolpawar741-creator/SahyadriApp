import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Auth } from '../../core/service/auth';

export type LoginRole = 'admin' | 'agent';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  f = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  error = signal('');
  busy = signal(false);
  showPw = signal(false);

  isMobileApp = !!(window as any)?.Capacitor?.isNativePlatform?.();
  roOnlyMode = signal<boolean>(this.isMobileApp);
  role = signal<LoginRole>('agent');

  ngOnInit() {
    const qRole = this.route.snapshot.queryParamMap.get('role');
    const qRoOnly = this.route.snapshot.queryParamMap.get('ro');

    if (qRoOnly === '1' || this.isMobileApp) {
      this.roOnlyMode.set(true);
      this.role.set('agent');
    } else if (qRole === 'admin') {
      this.role.set('admin');
    } else {
      this.role.set('agent');
    }
  }

  setRole(r: LoginRole) {
    if (this.roOnlyMode() || this.role() === r) return;
    this.role.set(r);
    this.error.set('');
    this.f.reset({ username: '', password: '' });
    this.showPw.set(false);
  }

  go() {
    if (this.f.invalid || this.busy()) return;
    const { username, password } = this.f.getRawValue();
    this.busy.set(true);
    this.error.set('');

    this.auth.login(username, password, this.role()).subscribe({
      next: () => {
        this.router.navigate([this.auth.isAgent() ? '/my-day' : '/dashboard']);
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(this.formatHttpError(err));
      },
    });
  }

  private formatHttpError(err: any): string {
    if (err?.error?.message) {
      return `[${err.status}] ${err.error.message}`;
    }

    if (err?.status === 0) {
      return (
        `[Network/Blocked Error - Status 0] Could not reach ${err?.url || 'API'}. ` +
        `Check internet connection or HTTP/CORS settings.`
      );
    }

    const serverDetail =
      typeof err?.error === 'string'
        ? err.error.slice(0, 140)
        : err?.message || err?.statusText || 'Unknown error';

    return `[HTTP ${err?.status ?? 'ERR'}] ${serverDetail}`;
  }
}
