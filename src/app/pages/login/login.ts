import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { Auth } from '../../core/service/auth';
import { BiometricService, LoginRole } from '../../core/service/biometric';

export type { LoginRole };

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
  private biometric = inject(BiometricService);

  f = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  error = signal('');
  busy = signal(false);
  showPw = signal(false);

  // Default to 'agent' (RO) on first open; hide Admin/RO flip switch on mobile APK
  isMobileApp = Capacitor.isNativePlatform();
  roOnlyMode = signal<boolean>(this.isMobileApp);
  role = signal<LoginRole>('agent');

  biometricSupported = signal(false);
  hasSavedBiometric = signal(false);

  async ngOnInit() {
    // Optional URL overrides: /login?role=admin or /login?ro=1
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

    // Enable biometric login ONLY on native mobile app, never on web
    if (this.isMobileApp) {
      const supported = await this.biometric.isDeviceSupported();
      this.biometricSupported.set(supported);

      if (supported) {
        const savedRole = this.roOnlyMode()
          ? ((await this.biometric.hasSavedCredentials('agent')) ? 'agent' : null)
          : await this.biometric.findSavedRole();

        if (savedRole) {
          this.role.set(savedRole);
          this.hasSavedBiometric.set(true);
          // Automatically trigger fingerprint / phone pattern lock on mobile app open
          await this.loginWithBiometric(true);
        }
      }
    }
  }

  async setRole(r: LoginRole) {
    if (this.roOnlyMode() || this.role() === r) return;
    this.role.set(r);
    this.error.set('');
    this.f.reset({ username: '', password: '' });
    this.showPw.set(false);

    if (this.isMobileApp && this.biometricSupported()) {
      const hasSaved = await this.biometric.hasSavedCredentials(r);
      this.hasSavedBiometric.set(hasSaved);
    }
  }

  go() {
    if (this.f.invalid || this.busy()) return;
    const { username, password } = this.f.getRawValue();
    this.performLogin(username, password, this.isMobileApp);
  }

  async loginWithBiometric(isAutoLaunch = false) {
    if (!this.isMobileApp || this.busy()) return;
    this.error.set('');

    if (!this.hasSavedBiometric()) {
      if (!isAutoLaunch) {
        this.error.set('Sign in once with your password first to enable fingerprint / pattern lock.');
      }
      return;
    }

    const result = await this.biometric.unlockCredentials(this.role());
    if (!result.creds) {
      if (!isAutoLaunch) {
        this.error.set(result.error || 'Device unlock cancelled or failed.');
      }
      return;
    }

    this.performLogin(result.creds.username, result.creds.password, false);
  }

  private performLogin(username: string, password: string, saveToBiometric: boolean) {
    this.busy.set(true);
    this.error.set('');
    const currentRole = this.role();

    this.auth.login(username, password, currentRole).subscribe({
      next: async () => {
        if (this.isMobileApp && saveToBiometric && this.biometricSupported()) {
          await this.biometric.saveCredentials(currentRole, username, password).catch(() => {});
        }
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
