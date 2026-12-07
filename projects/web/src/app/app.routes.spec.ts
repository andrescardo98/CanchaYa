import { routes } from './app.routes';
import { sesionGuard } from './core/sesion.guard';
import { AdministracionEscenarios } from './escenarios/administracion-escenarios/administracion-escenarios';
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

  it('HU3 AG-11: /mi-perfil exige sesión', () => {
    expect(ruta('/mi-perfil')?.canActivate).toContain(sesionGuard);
  });

  it('AG-11: /canchas, /iniciar-sesion y /registro no exigen sesión', () => {
    expect(ruta('/canchas')?.canActivate).toBeUndefined();
    for (const url of ['/iniciar-sesion', '/registro']) {
      expect(ruta(url), url).toBeDefined();
      expect(ruta(url)?.canActivate, url).toBeUndefined();
    }
  });
});
