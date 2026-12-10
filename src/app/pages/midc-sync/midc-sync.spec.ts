import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MidcSync } from './midc-sync';

describe('MidcSync', () => {
  let component: MidcSync;
  let fixture: ComponentFixture<MidcSync>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MidcSync]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MidcSync);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
