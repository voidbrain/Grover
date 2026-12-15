import { Routes } from '@angular/router';

// Titles are message keys; PageTitle words them in the chosen language.
export const routes: Routes = [
  { path: '', loadComponent: () => import('./dashboard').then((m) => m.Dashboard), title: 'title.dashboard' },
  {
    path: 'probes/:id',
    loadComponent: () => import('./probe-page').then((m) => m.ProbePage),
    title: 'title.probe',
  },
  {
    path: 'rooms/:id/map',
    loadComponent: () => import('./map/rig-map').then((m) => m.RigMap),
    title: 'title.map',
  },
  {
    path: 'plants/:id',
    loadComponent: () => import('./plant/plant-page').then((m) => m.PlantPage),
    title: 'title.plant',
  },
  {
    path: 'setup',
    loadComponent: () => import('./setup/setup-page').then((m) => m.SetupPage),
    title: 'title.setup',
  },
  {
    path: 'setup/rooms/:id',
    loadComponent: () => import('./setup/room-setup').then((m) => m.RoomSetup),
    title: 'title.room',
  },
  {
    path: 'setup/calendars/:id',
    loadComponent: () => import('./setup/calendar-setup').then((m) => m.CalendarSetup),
    title: 'title.calendar',
  },
  {
    path: 'setup/plants',
    loadComponent: () => import('./setup/plants-setup').then((m) => m.PlantsSetup),
    title: 'title.plants',
  },
  { path: '**', redirectTo: '' },
];
