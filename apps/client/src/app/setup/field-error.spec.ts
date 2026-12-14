import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Language } from '../language';
import { FieldError } from './field-error';

@Component({ imports: [FieldError], template: '<gr-field-error [state]="state()" />' })
class Host {
  readonly state = signal<{ touched(): boolean; errors(): readonly { message?: string }[] }>({
    touched: () => true,
    errors: () => [{ message: 'form.check' }],
  });
}

describe('FieldError', () => {
  beforeEach(() => localStorage.removeItem('grover.lang'));

  const text = (fixture: { nativeElement: HTMLElement }) => fixture.nativeElement.textContent!.trim();

  it('shows a message key in the chosen language, following a switch', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(text(fixture)).toBe('Controlla questo valore');
    TestBed.inject(Language).set('en');
    fixture.detectChanges();
    expect(text(fixture)).toBe('Check this value');
  });

  it('shows other text as it is, falls back to a default, and hides an untouched field', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.state.set({ touched: () => true, errors: () => [{ message: 'Too small' }] });
    fixture.detectChanges();
    expect(text(fixture)).toBe('Too small');
    fixture.componentInstance.state.set({ touched: () => true, errors: () => [{}] });
    fixture.detectChanges();
    expect(text(fixture)).toBe('Controlla questo valore');
    fixture.componentInstance.state.set({ touched: () => false, errors: () => [{}] });
    fixture.detectChanges();
    expect(text(fixture)).toBe('');
  });
});
