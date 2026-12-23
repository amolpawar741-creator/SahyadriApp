import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomerFollowups } from './customer-followups';

describe('CustomerFollowups', () => {
  let component: CustomerFollowups;
  let fixture: ComponentFixture<CustomerFollowups>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerFollowups]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CustomerFollowups);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
