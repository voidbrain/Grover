import { TestBed } from '@angular/core/testing';
import { Language } from '../language';
import { EditorRun } from './editor-run';
import { SetupError } from './setup-api';

describe('EditorRun', () => {
  beforeEach(() => localStorage.removeItem('grover.lang'));

  it('shows a refusal that is a message key in the chosen language, and the hub’s own words as they are', async () => {
    const run = TestBed.runInInjectionContext(() => new EditorRun());
    await run.run(
      () => Promise.reject(new SetupError(['form.hubUnreachable', 'name: Required'])),
      () => undefined,
    );
    expect(run.errors()).toEqual(['Hub non raggiungibile: non è stato salvato nulla.', 'name: Required']);
    TestBed.inject(Language).set('en');
    await run.run(
      () => Promise.reject(new SetupError(['form.hubUnreachable'])),
      () => undefined,
    );
    expect(run.errors()).toEqual(['Hub unreachable: nothing was saved.']);
  });
});
