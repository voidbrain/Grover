import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Hub } from '../hub';
import { Language } from '../language';
import { snapshot } from '../testing/rig-snapshot';
import { PlantsSetup } from './plants-setup';

const plants = [
  {
    id: 'nl',
    name: 'NL g2',
    strainId: 's1',
    breederId: 'b1',
    generation: 2,
    motherId: 'mom',
    potId: 'pot-1',
    startedOn: '2026-10-01',
    harvestedOn: null,
    endedOn: null,
  },
  {
    id: 'mom',
    name: 'Mother',
    strainId: 's1',
    breederId: 'b1',
    generation: 0,
    motherId: null,
    potId: null,
    startedOn: '2026-09-01',
    harvestedOn: null,
    endedOn: null,
  },
  {
    id: 'old',
    name: 'Old',
    strainId: null,
    breederId: null,
    generation: 1,
    motherId: null,
    potId: null,
    startedOn: null,
    harvestedOn: '2026-11-20',
    endedOn: null,
  },
];

/** The plants, strains and breeders page, in both languages (F-104-T05). */
describe('PlantsSetup', () => {
  async function render(lang: 'it' | 'en') {
    localStorage.removeItem('grover.snapshot');
    localStorage.setItem('grover.lang', lang);
    await TestBed.configureTestingModule({
      imports: [PlantsSetup],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    TestBed.inject(Hub).snapshot.set({
      ...snapshot,
      plants,
      strains: [
        {
          id: 's1',
          name: 'Strain',
          breederId: 'b1',
          parentIds: [],
          sativaPercent: 60,
          thcPercent: 18.5,
          cbdPercent: null,
          floweringDays: 63,
          autoflower: true,
          notes: '',
        },
      ],
      breeders: [{ id: 'b1', name: 'Breeder', website: null, notes: '' }],
    } as never);
    const fixture = TestBed.createComponent(PlantsSetup);
    fixture.detectChanges();
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, fixture };
  }
  const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ');

  it('reads Italian by default: groups, columns, origins, ages and strain rows', async () => {
    const { el } = await render('it');
    const t = text(el);
    for (const word of [
      '← Impostazioni',
      'Piante e varietà',
      'Aggiungi pianta',
      'In tenda',
      'In crescita altrove',
      'Pianta',
      'Varietà',
      'Origine',
      'Seme da',
      '2ª talea di Mother',
      'Prendi talee',
      'Raccogli',
      'Termina',
      'Modifica',
      'da seme',
      '(auto)',
      '60 % sativa / 40 % indica',
      '18,5 %',
      '63 giorni',
      'Aggiungi varietà',
      'Aggiungi breeder',
      'Mostra le piante raccolte e terminate (1)',
    ])
      expect(t, word).toContain(word);
    for (const word of ['Add plant', 'In the tent', 'Take cuttings', 'Strains', 'days', 'Show harvested'])
      expect(t, word).not.toContain(word);
  });

  it('shows the past plants with Italian dates, and English when chosen', async () => {
    const { el, fixture } = await render('it');
    el.querySelector<HTMLInputElement>('.show input')!.click();
    fixture.detectChanges();
    expect(text(el)).toContain('Raccolta il 20/11/2026');
    TestBed.inject(Language).set('en');
    fixture.detectChanges();
    expect(text(el)).toContain('Harvested 2026-11-20');
    expect(text(el)).toContain('2nd cutting of Mother');
    expect(text(el)).toContain('Show harvested & ended plants (1)');
  });

  it('opens the plant, strain and breeder editors in Italian, and says why a save is refused', async () => {
    const { el, fixture } = await render('it');
    const open = async (label: string) => {
      [...el.querySelectorAll('button')].find((b) => b.textContent!.trim() === label)!.click();
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await open('Aggiungi pianta');
    const plant = el.querySelector('gr-plant-editor')!;
    expect(plant.querySelector('h3')!.textContent).toBe('Nuova pianta');
    for (const word of [
      'Varietà',
      'Seme da (breeder)',
      'Generazione',
      'Substrato',
      'Idroponica',
      'Cocco',
      'Terra',
      'Resa (g)',
    ])
      expect(text(plant as HTMLElement), word).toContain(word);
    plant.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text(plant as HTMLElement)).toContain('Dagli un nome');

    await open('Aggiungi varietà');
    const strain = el.querySelector('gr-strain-editor')!;
    expect(strain.querySelector('h3')!.textContent).toBe('Nuova varietà');
    expect(text(strain as HTMLElement)).toContain('Incrocio di (ascendenza)');
    expect(text(strain as HTMLElement)).toContain('L’indica è il resto.');

    await open('Aggiungi breeder');
    const breeder = el.querySelector('gr-breeder-editor')!;
    expect(breeder.querySelector('h3')!.textContent).toBe('Nuovo breeder');
    expect(text(breeder as HTMLElement)).toContain('Sito web');
  });
});
