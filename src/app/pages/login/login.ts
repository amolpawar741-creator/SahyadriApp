import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../core/service/auth';

export type LoginRole = 'admin' | 'agent';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
 private fb = inject(FormBuilder);
  private auth = inject(Auth);
  private router = inject(Router);

  f = this.fb.nonNullable.group({ username: ['', Validators.required], password: ['', Validators.required] });
  error = signal('');
  busy = signal(false);
  showPw = signal(false);
  role = signal<LoginRole>('admin');

  setRole(r: LoginRole) {
    if (this.role() === r) return;
    this.role.set(r);
    this.error.set('');
    this.f.reset({ username: '', password: '' });
    this.showPw.set(false);
  }

  go() {
    if (this.f.invalid || this.busy()) return;
    this.busy.set(true); this.error.set('');
    const { username, password } = this.f.getRawValue();

    // NOTE: Auth.login must accept the role as a 3rd argument (see notes)
    this.auth.login(username, password, this.role()).subscribe({
      next: () => this.router.navigate([this.auth.isAgent() ? '/customers' : '/dashboard']),
      error: e => {
        this.error.set(e.error?.message ?? 'Could not sign in. Check the API is running.');
        this.busy.set(false);
      }
    });
  }
}
