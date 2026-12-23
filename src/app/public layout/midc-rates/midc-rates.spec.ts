import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MidcRates } from './midc-rates';

describe('MidcRates', () => {
  let component: MidcRates;
  let fixture: ComponentFixture<MidcRates>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MidcRates]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MidcRates);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
