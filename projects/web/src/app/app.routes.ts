import { Routes } from '@angular/router';
import { PaginaPendiente } from './core/pagina-pendiente';
import { sesionGuard } from './core/sesion.guard';

// Las rutas sin canActivate son públicas (AG-11); las que llevan sesionGuard exigen sesión (CA5 de HU2).
// Las páginas de inicio de cada rol (identidad/pagina-inicio.ts) usan PaginaPendiente hasta que exista su pantalla.
export const routes: Routes = [
  {
    path: 'iniciar-sesion', // HU2
    loadComponent: () => import('./identidad/inicio-sesion/inicio-sesion').then((m) => m.InicioSesion),
  },
  {
    path: 'registro', // HU1
    loadComponent: () => import('./identidad/registro/registro').then((m) => m.Registro),
  },
  { path: 'canchas', component: PaginaPendiente }, // HU18: buscar canchas no exige sesión
  {
    // El guard de la ruta padre protege también a sus hijas (P1 de HU6)
    path: 'mis-escenarios',
    canActivate: [sesionGuard],
    children: [
      { path: '', component: PaginaPendiente }, // La lista «Mis escenarios» todavía no tiene HU
      {
        path: ':escenarioId/canchas', // HU6
        loadComponent: () =>
          import('./escenarios/canchas-escenario/canchas-escenario').then((m) => m.CanchasEscenario),
      },
    ],
  },
  { path: 'administracion', component: PaginaPendiente, canActivate: [sesionGuard] }, // HU13
];
