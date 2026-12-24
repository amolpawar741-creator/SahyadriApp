import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MidcMapExplorer } from './midc-map-explorer';

describe('MidcMapExplorer', () => {
  let component: MidcMapExplorer;
  let fixture: ComponentFixture<MidcMapExplorer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MidcMapExplorer]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MidcMapExplorer);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
