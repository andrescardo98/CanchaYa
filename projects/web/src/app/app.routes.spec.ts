import { routes } from './app.routes';
import { PaginaPendiente } from './core/pagina-pendiente';
import { sesionGuard } from './core/sesion.guard';
import { AdministracionEscenarios } from './escenarios/administracion-escenarios/administracion-escenarios';
import { BusquedaCanchas } from './escenarios/busqueda-canchas/busqueda-canchas';
import { PerfilEscenario } from './escenarios/perfil-escenario/perfil-escenario';
import { TiposCancha } from './escenarios/tipos-cancha/tipos-cancha';
import { PAGINA_INICIO } from './identidad/pagina-inicio';

function ruta(url: string) {
  return routes.find((r) => `/${r.path}` === url);
}

describe('rutas', () => {
  it('CA1: la página de inicio de cada rol es una ruta que existe', () => {
    for (const url of Object.values(PAGINA_INICIO)) {
      expect(ruta(url), url).toBeDefined();
    }
  });

  it('CA5: /mis-escenarios y /administracion exigen sesión', () => {
    expect(ruta('/mis-escenarios')?.canActivate).toContain(sesionGuard);
    expect(ruta('/administracion')?.canActivate).toContain(sesionGuard);
  });

  it('HU6 (P1): las canchas del escenario son una ruta hija de /mis-escenarios, que exige sesión', () => {
    const misEscenarios = ruta('/mis-escenarios');
    const hijas = misEscenarios?.children?.map((r) => r.path);
    expect(hijas).toContain(':escenarioId/canchas');
    // La hija no repite el guard: Angular revisa primero el de la ruta padre
    expect(misEscenarios?.canActivate).toContain(sesionGuard);
  });

  it('HU13 (P6): /administracion lleva a /administracion/escenarios, que carga la administración de escenarios', async () => {
    const hijas = ruta('/administracion')?.children ?? [];
    expect(hijas.find((r) => r.path === '')).toMatchObject({
      redirectTo: 'escenarios',
      pathMatch: 'full',
    });

    const escenarios = hijas.find((r) => r.path === 'escenarios');
    const componente = await escenarios?.loadComponent?.();
    expect(componente).toBe(AdministracionEscenarios);
  });

  it('HU15 (P1 y P6): /administracion/tipos-cancha carga la pantalla de tipos de cancha y exige sesión', async () => {
    const administracion = ruta('/administracion');
    const tipos = administracion?.children?.find((r) => r.path === 'tipos-cancha');
    expect(await tipos?.loadComponent?.()).toBe(TiposCancha);
    // La hija no repite el guard: Angular revisa primero el de la ruta padre
    expect(administracion?.canActivate).toContain(sesionGuard);
  });

  it('HU7 (P1): los horarios del escenario son una ruta hija de /mis-escenarios, que exige sesión', () => {
    const misEscenarios = ruta('/mis-escenarios');
    expect(misEscenarios?.children?.map((r) => r.path)).toContain(':escenarioId/horarios');
    expect(misEscenarios?.canActivate).toContain(sesionGuard);
  });

  it('HU3 AG-11: /mi-perfil exige sesión', () => {
    expect(ruta('/mi-perfil')?.canActivate).toContain(sesionGuard);
  });

  it('CA9 de HU18: la búsqueda de canchas no exige sesión', async () => {
    const canchas = ruta('/canchas');
    expect(canchas?.canActivate).toBeUndefined();
    expect(await canchas?.loadComponent?.()).toBe(BusquedaCanchas);
  });

  it('CA8 de HU18: «Ver escenario» lleva al perfil público de HU19', async () => {
    const perfil = ruta('/escenarios/:escenarioId');
    expect(perfil).toBeDefined();
    expect(perfil?.canActivate).toBeUndefined();
    expect(await perfil?.loadComponent?.()).toBe(PerfilEscenario);
  });

  it('AG-11: /canchas, /iniciar-sesion y /registro no exigen sesión', () => {
    expect(ruta('/canchas')?.canActivate).toBeUndefined();
    for (const url of ['/iniciar-sesion', '/registro']) {
      expect(ruta(url), url).toBeDefined();
      expect(ruta(url)?.canActivate, url).toBeUndefined();
    }
  });

  it('CA6 de HU19: /escenarios/:escenarioId no exige sesión y carga el perfil del escenario', async () => {
    const perfil = ruta('/escenarios/:escenarioId');
    expect(perfil).toBeDefined();
    expect(perfil?.canActivate).toBeUndefined();
    expect(await perfil?.loadComponent?.()).toBe(PerfilEscenario);
  });

  it('CA5 de HU19 (P7): /canchas/:canchaId/disponibilidad existe sin sesión hasta la pantalla de HU20', () => {
    const disponibilidad = ruta('/canchas/:canchaId/disponibilidad');
    expect(disponibilidad?.component).toBe(PaginaPendiente);
    expect(disponibilidad?.canActivate).toBeUndefined();
  });
});
