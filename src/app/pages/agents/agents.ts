import { Component, OnInit, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Api } from '../../core/service/api';
import { Agent } from '../../core/models';
import { API_URL } from '../../core/env/env';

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
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);

  private apiOrigin = API_URL.replace(/\/api\/?$/, '');

  perf = signal<any[]>([]);
  all = signal<Agent[]>([]);
  logins = signal<AgentLogin[]>([]);
  creds = signal<Creds | null>(null);
  error = signal('');
  busy = signal(false);
  showPw = signal(false);
  deletingId = signal<number | null>(null);
  editId = 0;

  selectedPhotoFile = signal<File | null>(null);
  photoPreview = signal<string | null>(null);

  f = this.fb.nonNullable.group({
    name: ['', Validators.required],
    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: [''],
    region: [''],
    commissionTerms: [''],
    isActive: [true],
    password: ['', Validators.minLength(6)]
  });

  ngOnInit() { this.load(); }

  load() {
    this.api.get<any[]>('agents/performance').subscribe(p => this.perf.set(p));
    this.api.get<Agent[]>('agents').subscribe(a => this.all.set(a));
    this.api.get<AgentLogin[]>('agents/logins').subscribe(l => this.logins.set(l));
  }

  loginOf(agentId: number) { return this.logins().find(l => l.agentId === agentId); }
  invalid(k: string) { const c = this.f.get(k); return !!c && c.invalid && c.touched; }

  agentPhotoUrl(agentId: number): string | null {
    const a = this.all().find(x => x.id === agentId) as any;
    if (!a?.photoUrl) return null;
    return a.photoUrl.startsWith('http') ? a.photoUrl : `${this.apiOrigin}${a.photoUrl}`;
  }

  agentRate(agentId: number): number {
    const a = this.all().find(x => x.id === agentId) as any;
    const raw = String(a?.commissionTerms ?? '');
    const m = raw.match(/\d+(\.\d+)?/);
    return m ? Number(m[0]) : 0;
  }

  onPhotoSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.error.set('Please select a valid image file.');
      return;
    }

    this.error.set('');
    this.selectedPhotoFile.set(file);

    const reader = new FileReader();
    reader.onload = () => this.photoPreview.set(reader.result as string);
    reader.readAsDataURL(file);
  }

  clearPhoto(input?: HTMLInputElement) {
    this.selectedPhotoFile.set(null);
    this.photoPreview.set(this.editId ? this.agentPhotoUrl(this.editId) : null);
    if (input) input.value = '';
  }

  edit(id: number) {
    const a = this.all().find(x => x.id === id);
    if (!a) return;
    this.editId = id;
    this.error.set('');
    this.selectedPhotoFile.set(null);
    this.photoPreview.set(this.agentPhotoUrl(id));
    this.f.patchValue({ ...(a as any), password: '' });
    scrollTo(0, 0);
  }

  reset() {
    this.editId = 0;
    this.error.set('');
    this.showPw.set(false);
    this.selectedPhotoFile.set(null);
    this.photoPreview.set(null);
    this.f.reset({ isActive: true });
  }

  save() {
    if (this.f.invalid) { this.f.markAllAsTouched(); return; }
    this.busy.set(true);
    this.error.set('');
    const raw = this.f.getRawValue();
    const { password, ...rest } = raw;
    const agent = {
      ...rest,
      commissionTerms: rest.commissionTerms !== null && rest.commissionTerms !== undefined
        ? String(rest.commissionTerms)
        : ''
    };
    const photoFile = this.selectedPhotoFile();

    if (this.editId) {
      const targetId = this.editId;
      this.api.put(`agents/${targetId}`, agent).subscribe({
        next: () => {
          if (photoFile) {
            this.uploadPhotoAndFinish(targetId, photoFile);
          } else {
            this.busy.set(false);
            this.reset();
            this.load();
          }
        },
        error: e => this.fail(e, 'Could not update agent.')
      });
    } else {
      this.api.post<any>('agents', { ...agent, password }).subscribe({
        next: r => {
          const credsObj = {
            name: r.name,
            username: r.username,
            password: r.temporaryPassword ?? (password || '(the password you entered)')
          };
          if (photoFile && r.id) {
            this.uploadPhotoAndFinish(r.id, photoFile, credsObj);
          } else {
            this.creds.set(credsObj);
            this.busy.set(false);
            this.reset();
            this.load();
          }
        },
        error: e => this.fail(e, 'Could not save agent.')
      });
    }
  }

  private uploadPhotoAndFinish(agentId: number, file: File, credsObj?: Creds) {
    const fd = new FormData();
    fd.append('file', file, file.name);

    this.http.post<any>(`${API_URL}/agents/${agentId}/photo`, fd).subscribe({
      next: () => {
        if (credsObj) this.creds.set(credsObj);
        this.busy.set(false);
        this.reset();
        this.load();
      },
      error: e => {
        console.error('Photo upload error:', e);
        if (credsObj) this.creds.set(credsObj);
        this.busy.set(false);
        this.reset();
        this.load();
        const detail = e.error?.message ?? e.error?.title ?? `HTTP ${e.status}`;
        alert(`RO saved, but photo upload failed (${detail}).`);
      }
    });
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
      next: r => { this.creds.set({ name: p.name, username: r.username, password: r.temporaryPassword ?? pw }), this.load(); },
      error: e => alert(e.error?.message ?? 'Could not reset password.')
    });
  }

  copyCreds(c: Creds) {
    const text = `Username: ${c.username}\nPassword: ${c.password}`;
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => alert(text));
    else alert(text);
  }

  private fail(e: any, fallback: string) {
    this.busy.set(false);
    this.error.set(e.error?.message ?? fallback);
  }
}
