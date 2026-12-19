import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../../core/service/api';
import { Agent } from '../../core/models';

interface AgentLogin { agentId: number; username: string; isActive: boolean; }
interface Creds { name: string; username: string; password: string; }

@Component({
  selector: 'app-agents',
  imports: [ReactiveFormsModule, CurrencyPipe],
  templateUrl: './agents.html',
  styleUrl: './agents.css',
})
export class Agents implements OnInit {
  private api = inject(Api);
  private fb = inject(FormBuilder);

  perf = signal<any[]>([]);
  all = signal<Agent[]>([]);
  logins = signal<AgentLogin[]>([]);
  creds = signal<Creds | null>(null);
  error = signal('');
  busy = signal(false);
  showPw = signal(false);
  deletingId = signal<number | null>(null);
  editId = 0;

  f = this.fb.nonNullable.group({
    name: ['', Validators.required],
    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: [''],
    region: [''],
    commissionTerms: [''],
    isActive: [true],
    password: ['', Validators.minLength(6)]          // optional; blank = auto-generate
  });

  ngOnInit() { this.load(); }

  load() {
    this.api.get<any[]>('agents/performance').subscribe(p => this.perf.set(p));
    this.api.get<Agent[]>('agents').subscribe(a => this.all.set(a));
    this.api.get<AgentLogin[]>('agents/logins').subscribe(l => this.logins.set(l));
  }

  loginOf(agentId: number) { return this.logins().find(l => l.agentId === agentId); }
  invalid(k: string) { const c = this.f.get(k); return !!c && c.invalid && c.touched; }

  edit(id: number) {
    const a = this.all().find(x => x.id === id);
    if (!a) return;
    this.editId = id;
    this.error.set('');
    this.f.patchValue({ ...(a as any), password: '' });
    scrollTo(0, 0);
  }

  reset() {
    this.editId = 0;
    this.error.set('');
    this.showPw.set(false);
    this.f.reset({ isActive: true });
  }

  save() {
    if (this.f.invalid) { this.f.markAllAsTouched(); return; }
    this.busy.set(true);
    this.error.set('');
    const { password, ...agent } = this.f.getRawValue();

    if (this.editId) {
      this.api.put(`agents/${this.editId}`, agent).subscribe({
        next: () => { this.busy.set(false); this.reset(); this.load(); },
        error: e => this.fail(e, 'Could not update agent.')
      });
    } else {
      this.api.post<any>('agents', { ...agent, password }).subscribe({
        next: r => {
          this.busy.set(false);
          this.creds.set({
            name: r.name,
            username: r.username,
            password: r.temporaryPassword ?? (password || '(the password you entered)')
          });
          this.reset();
          this.load();
        },
        error: e => this.fail(e, 'Could not save agent.')
      });
    }
  }

  deleteAgent(p: any) {
    if (this.deletingId()) return;
    if (!confirm(`Are you sure you want to delete RO "${p.name}" (${p.agentCode})? Their login will be disabled.`)) {
      return;
    }

    this.deletingId.set(p.agentId);
    this.api.delete(`agents/${p.agentId}`).subscribe({
      next: () => {
        this.deletingId.set(null);
        if (this.editId === p.agentId) {
          this.reset();
        }
        this.load();
      },
      error: (e: any) => {
        this.deletingId.set(null);
        alert(e.error?.message ?? 'Could not delete RO.');
      }
    });
  }


  // For agents created before logins existed
  createLogin(p: any) {
    const pw = prompt(`Password for ${p.name} (leave blank to auto-generate, min 6 characters)`);
    if (pw === null) return;
    this.api.post<any>(`agents/${p.agentId}/create-login`, { password: pw }).subscribe({
      next: r => { this.creds.set({ name: p.name, username: r.username, password: r.temporaryPassword ?? pw }); this.load(); },
      error: e => alert(e.error?.message ?? 'Could not create login.')
    });
  }

  resetPassword(p: any) {
    const pw = prompt(`New password for ${p.name} (leave blank to auto-generate, min 6 characters)`);
    if (pw === null) return;
    this.api.post<any>(`agents/${p.agentId}/reset-password`, { password: pw }).subscribe({
      next: r => this.creds.set({ name: p.name, username: r.username, password: r.temporaryPassword ?? pw }),
      error: e => alert(e.error?.message ?? 'Could not reset password.')
    });
  }

  copyCreds(c: Creds) {
    const text = `Username: ${c.username}\nPassword: ${c.password}`;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => alert(text));
    else alert(text);     // plain-HTTP sites have no clipboard access
  }

  private fail(e: any, fallback: string) {
    this.busy.set(false);
    this.error.set(e.error?.message ?? fallback);
  }
}
