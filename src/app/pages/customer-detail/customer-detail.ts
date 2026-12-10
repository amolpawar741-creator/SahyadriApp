import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../../core/service/api';
import { FOLLOWUP_TYPES, STAGES, label } from '../../core/models';


@Component({
  selector: 'app-customer-detail',
  imports: [ReactiveFormsModule, FormsModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './customer-detail.html',
  styleUrl: './customer-detail.css',
})
export class CustomerDetail {
private api = inject(Api); private route = inject(ActivatedRoute); private fb = inject(FormBuilder);
  stages = STAGES; types = FOLLOWUP_TYPES; label = label;
  c = signal<any>(null); history = signal<any[]>([]); matches = signal<any[]>([]); error = signal('');
  id = +this.route.snapshot.paramMap.get('id')!;
  fu = this.fb.nonNullable.group({
    followUpDate: [new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16), Validators.required],
    type: ['Call'], summary: ['', Validators.required], customerResponse: [''], stageAfter: ['Contacted'], nextAction: [''], nextFollowUpDate: ['']
  });
  req = this.fb.nonNullable.group({ requiredDistrict: [''], requiredAreaSqm: [0, [Validators.required, Validators.min(1)]], budget: [0] });
  ngOnInit() { this.reload(); }
  reload() {
    this.api.get<any>(`customers/${this.id}`).subscribe(c => { this.c.set(c); this.fu.patchValue({ stageAfter: c.stage }); });
    this.api.get<any[]>(`followups/customer/${this.id}`).subscribe(h => this.history.set(h));
  }
  setStage(stage: string) { this.api.patch(`customers/${this.id}/stage`, { stage, isLost: false }).subscribe(() => this.reload()); }
  addFollowUp() {
    const v = this.fu.getRawValue();
    this.api.post('followups', { ...v, customerId: this.id, nextFollowUpDate: v.nextFollowUpDate || null }).subscribe({
      next: () => { this.error.set(''); this.fu.patchValue({ summary: '', customerResponse: '', nextAction: '', nextFollowUpDate: '' }); this.reload(); },
      error: e => this.error.set(e.error?.message ?? 'Could not save follow-up.') });
  }
  addReq() { this.api.post(`customers/${this.id}/requirements`, this.req.getRawValue()).subscribe(() => this.reload()); }
  match(reqId: number) { this.api.get<any[]>(`customers/${this.id}/requirements/${reqId}/matches`).subscribe(m => this.matches.set(m)); }
}
