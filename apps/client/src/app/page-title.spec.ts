import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter } from '@angular/router';
import { Language } from './language';
import { PageTitle } from './page-title';

@Component({ template: '' })
class Blank {}

describe('PageTitle', () => {
  beforeEach(() => {
    localStorage.removeItem('grover.lang');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Blank },
          { path: 'setup', component: Blank, title: 'title.setup' },
        ]),
        { provide: TitleStrategy, useClass: PageTitle },
      ],
    });
  });
  afterEach(() => localStorage.removeItem('grover.lang'));

  it('words the route title in the chosen language and again when it changes', async () => {
    const title = TestBed.inject(Title);
    await TestBed.inject(Router).navigateByUrl('/setup');
    TestBed.tick();
    expect(title.getTitle()).toBe('Impostazioni · Grover');
    TestBed.inject(Language).set('en');
    TestBed.tick();
    expect(title.getTitle()).toBe('Setup · Grover');
    await TestBed.inject(Router).navigateByUrl('/');
    TestBed.tick();
    expect(title.getTitle()).toBe('Grover');
  });
});
