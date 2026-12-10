import { Routes } from '@angular/router';
import { PaginaPendiente } from './core/pagina-pendiente';
import { sesionGuard } from './core/sesion.guard';

// Las rutas sin canActivate son públicas (AG-11); las que llevan sesionGuard exigen sesión (CA5 de HU2).
// Las páginas de inicio de cada rol (identidad/pagina-inicio.ts) usan PaginaPendiente hasta que exista su pantalla.
export const routes: Routes = [
  {
    path: 'iniciar-sesion', // HU2
    loadComponent: () =>
      import('./identidad/inicio-sesion/inicio-sesion').then((m) => m.InicioSesion),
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
  {
    path: 'canchas', // HU18: buscar canchas no exige sesión (CA9)
    loadComponent: () =>
      import('./escenarios/busqueda-canchas/busqueda-canchas').then((m) => m.BusquedaCanchas),
  },
  // HU19 (P7): «Ver disponibilidad» lleva aquí. Pública (AG-11); HU20 reemplaza la página pendiente
  { path: 'canchas/:canchaId/disponibilidad', component: PaginaPendiente },
  {
    // HU19: la ficha del escenario no exige sesión (CA6, AG-11). «Ver escenario» de HU18 lleva aquí (CA8)
    path: 'escenarios/:escenarioId',
    loadComponent: () =>
      import('./escenarios/perfil-escenario/perfil-escenario').then((m) => m.PerfilEscenario),
  },
  // HU5 (P1): mientras no haya una HU para la lista de escenarios, /mis-escenarios lleva al registro.
  // El guard va en la ruta padre porque una ruta con redirectTo no admite canActivate; también
  // protege a las demás hijas (P1 de HU6)
  {
    path: 'mis-escenarios',
    canActivate: [sesionGuard],
    children: [
      { path: '', redirectTo: 'nuevo', pathMatch: 'full' },
      {
        path: 'nuevo',
        loadComponent: () =>
          import('./escenarios/registro-escenario/registro-escenario').then(
            (m) => m.RegistroEscenario,
          ),
      },
      {
        path: ':escenarioId/canchas', // HU6
        loadComponent: () =>
          import('./escenarios/canchas-escenario/canchas-escenario').then((m) => m.CanchasEscenario),
      },
      {
        path: ':escenarioId/horarios', // HU7
        loadComponent: () =>
          import('./escenarios/horarios-escenario/horarios-escenario').then((m) => m.HorariosEscenario),
      },
    ],
  },
  // HU13 (P6): /administracion lleva a la administración de escenarios. Deja lugar para los tipos
  // de cancha (HU14 a HU17). El guard va en la ruta padre, como en /mis-escenarios
  {
    path: 'administracion',
    canActivate: [sesionGuard],
    children: [
      { path: '', redirectTo: 'escenarios', pathMatch: 'full' },
      {
        path: 'escenarios',
        loadComponent: () =>
          import('./escenarios/administracion-escenarios/administracion-escenarios').then(
            (m) => m.AdministracionEscenarios,
          ),
      },
      {
        path: 'tipos-cancha', // HU15 (P1 y P6): por ahora solo por la dirección; el menú es de HU4
        loadComponent: () => import('./escenarios/tipos-cancha/tipos-cancha').then((m) => m.TiposCancha),
      },
    ],
  },
];
