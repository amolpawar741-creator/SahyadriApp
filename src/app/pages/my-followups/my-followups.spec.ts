import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MyFollowups } from './my-followups';

describe('MyFollowups', () => {
  let component: MyFollowups;
  let fixture: ComponentFixture<MyFollowups>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyFollowups]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MyFollowups);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
