import { routes } from './app.routes';
import { sesionGuard } from './core/sesion.guard';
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
