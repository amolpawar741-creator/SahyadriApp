import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { API_URL } from '../../core/env/env';
import { Auth } from '../../core/service/auth';
import { TPipe } from '../../core/pipes/t-pipe';

@Component({
  selector: 'app-agent-profile',
  imports: [ReactiveFormsModule, RouterLink, TPipe],
  templateUrl: './agent-profile.html',
  styleUrl: './agent-profile.css',
})
export class AgentProfile implements OnInit {
  private api = inject(Api);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  auth = inject(Auth);

  private apiOrigin = API_URL.replace(/\/api\/?$/, '');

  loading = signal(true);
  saving = signal(false);
  error = signal('');
  success = signal('');
  showPw = signal(false);

  agentCode = signal('');
  region = signal('');
  photoPreview = signal<string | null>(null);
  private rawPhotoValue: string | null = null;

  f = this.fb.nonNullable.group({
    name: ['', Validators.required],
    mobile: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', Validators.email],
    address: [''],
    newPassword: ['', Validators.minLength(6)],
  });

  photoSrc(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    return `${this.apiOrigin}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  ngOnInit() {
    this.api.get<any>('agent-profile').subscribe({
      next: p => {
        this.loading.set(false);
        this.agentCode.set(p.agentCode ?? '');
        this.region.set(p.region ?? '');
        this.rawPhotoValue = p.photoUrl ?? null;
        this.photoPreview.set(this.photoSrc(p.photoUrl));
        this.f.patchValue({
          name: p.name ?? '',
          mobile: p.mobile ?? '',
          email: p.email ?? '',
          address: p.address ?? '',
          newPassword: '',
        });
      },
      error: (e: any) => {
        this.loading.set(false);
        this.error.set(e.error?.message ?? 'Could not load profile.');
      },
    });
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.error.set('Please select a valid image file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 256;
        let { width, height } = img;
        if (width > height && width > maxSide) {
          height = Math.round((height * maxSide) / width);
          width = maxSide;
        } else if (height > maxSide) {
          width = Math.round((width * maxSide) / height);
          height = maxSide;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        this.rawPhotoValue = dataUrl;
        this.photoPreview.set(dataUrl);
        this.error.set('');
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  removePhoto() {
    this.rawPhotoValue = null;
    this.photoPreview.set(null);
  }

  invalid(k: string) {
    const c = this.f.get(k);
    return !!c && c.invalid && c.touched;
  }

  save() {
    if (this.f.invalid || this.saving()) {
      this.f.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    const raw = this.f.getRawValue();
    const payload = {
      name: raw.name,
      mobile: raw.mobile,
      email: raw.email,
      address: raw.address,
      photoUrl: this.rawPhotoValue,
      newPassword: raw.newPassword || null,
    };

    this.api.put<any>('agent-profile', payload).subscribe({
      next: res => {
        this.saving.set(false);
        this.f.controls.newPassword.setValue('');
        this.rawPhotoValue = res?.photoUrl ?? this.rawPhotoValue;
        const resolved = this.photoSrc(this.rawPhotoValue);
        this.photoPreview.set(resolved);

        try {
          localStorage.setItem('name', raw.name);
          if (resolved) localStorage.setItem('agentPhoto', resolved);
          else localStorage.removeItem('agentPhoto');
          window.dispatchEvent(new Event('profile-updated'));
        } catch { /* ignore storage errors */ }

        this.router.navigate(['/my-day']);
      },
      error: (e: any) => {
        this.saving.set(false);
        this.error.set(e.error?.message ?? 'Could not update profile.');
      },
    });
  }
}
