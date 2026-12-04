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
  {
    path: 'mi-perfil', // HU3: el enlace va en el menú de usuario de HU4 (P3)
    loadComponent: () => import('./identidad/perfil/perfil').then((m) => m.Perfil),
    canActivate: [sesionGuard],
  },
  { path: 'canchas', component: PaginaPendiente }, // HU18: buscar canchas no exige sesión
  { path: 'mis-escenarios', component: PaginaPendiente, canActivate: [sesionGuard] },
  { path: 'administracion', component: PaginaPendiente, canActivate: [sesionGuard] }, // HU13
];
