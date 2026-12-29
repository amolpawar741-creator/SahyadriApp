import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PlotExport } from './plot-export';

describe('PlotExport', () => {
  let component: PlotExport;
  let fixture: ComponentFixture<PlotExport>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlotExport]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PlotExport);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
