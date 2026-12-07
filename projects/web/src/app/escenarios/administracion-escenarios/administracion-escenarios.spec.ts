import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatChipOptionHarness } from '@angular/material/chips/testing';
import { MatTableHarness } from '@angular/material/table/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { EscenarioAdministracion } from '../escenarios.service';

const URL_ESCENARIOS = `${environment.apiUrl}/escenarios`;

const PORVENIR: EscenarioAdministracion = {
  id: 'e1',
  nombre: 'Canchas El Porvenir',
  ciudad: 'Rionegro',
  propietario: 'Carolina Ospina',
  estado: 'INACTIVO',
};
const GOL_CENTER: EscenarioAdministracion = {
  id: 'e2',
  nombre: 'Gol Center Marinilla',
  ciudad: 'Marinilla',
  propietario: 'Hernán Giraldo',
  estado: 'ACTIVO',
};

// El backend (EscenarioController) lo reemplaza HttpTestingController; las rutas son las reales de
// app.routes.ts. Los filtros y la tabla de Material se manejan con sus harness de prueba.
describe('AdministracionEscenarios', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let material: HarnessLoader;
  let pagina: HTMLElement;

  beforeEach(() => {
    // La ruta exige sesión (sesionGuard): basta con que haya un token guardado
    localStorage.setItem('canchaya.token', 'token');
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
  });

  /** Abre la pantalla por /administracion (P6) sin responder todavía la lista. */
  async function abrir() {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/administracion');
    harness.detectChanges();
    pagina = harness.routeNativeElement!;
    material = TestbedHarnessEnvironment.loader(harness.fixture);
  }

  /** La petición de la lista que está esperando: sin filtro o con ?estado=. */
  function pedidoLista(estado?: string) {
    return backend.expectOne(
      (r) =>
        r.method === 'GET' &&
        r.url === URL_ESCENARIOS &&
        (estado ? r.params.get('estado') === estado : !r.params.has('estado')),
    );
  }

  async function responder(
    peticion: ReturnType<typeof pedidoLista>,
    cuerpo: EscenarioAdministracion[] | RespuestaError | null,
    estado = 200,
  ) {
    peticion.flush(cuerpo, { status: estado, statusText: '' });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  async function filtro(texto: string) {
    return material.getHarness(MatChipOptionHarness.with({ text: texto }));
  }

  async function filas() {
    const tabla = await material.getHarnessOrNull(MatTableHarness);
    return tabla ? tabla.getCellTextByIndex() : null;
  }

  function aviso() {
    return pagina.querySelector('.aviso')?.textContent?.trim() ?? null;
  }

  it('CA1: al abrir pide todos los escenarios y muestra nombre, ciudad, propietario y estado', async () => {
    await abrir();
    await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);

    expect(await (await filtro('Todos')).isSelected()).toBe(true);
    // El nombre del estado sale del catálogo (P9), no del valor del backend
    expect(await filas()).toEqual([
      ['Canchas El Porvenir', 'Rionegro', 'Carolina Ospina', mensajes.estado('INACTIVO')],
      ['Gol Center Marinilla', 'Marinilla', 'Hernán Giraldo', mensajes.estado('ACTIVO')],
    ]);
    // AG-14: el id no se muestra
    expect(pagina.textContent).not.toContain('e1');
  });

  it('CA1: al elegir «Inactivos» pide ?estado=INACTIVO y muestra solo lo que llega', async () => {
    await abrir();
    await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);

    await (await filtro('Inactivos')).select();
    await responder(pedidoLista('INACTIVO'), [PORVENIR]);

    expect(await (await filtro('Inactivos')).isSelected()).toBe(true);
    expect(await (await filtro('Todos')).isSelected()).toBe(false);
    expect(await filas()).toEqual([
      ['Canchas El Porvenir', 'Rionegro', 'Carolina Ospina', mensajes.estado('INACTIVO')],
    ]);

    await (await filtro('Activos')).select();
    await responder(pedidoLista('ACTIVO'), [GOL_CENTER]);
    expect((await filas())?.map((fila) => fila[0])).toEqual(['Gol Center Marinilla']);

    await (await filtro('Todos')).select();
    await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);
    expect(await filas()).toHaveLength(2);
  });

  it('CA1: pulsar el filtro que ya está elegido no lo deja sin filtro ni vuelve a pedir la lista', async () => {
    await abrir();
    await responder(pedidoLista(), [PORVENIR]);

    const todos = await filtro('Todos');
    await todos.toggle();
    await harness.fixture.whenStable();

    expect(await todos.isSelected()).toBe(true);
    backend.expectNone(URL_ESCENARIOS);
  });

  it('CA1: si se cambia de filtro antes de que llegue la lista, solo cuenta la del último filtro', async () => {
    await abrir();
    const primera = pedidoLista();

    await (await filtro('Inactivos')).select();
    // switchMap cancela la petición anterior: su respuesta ya no puede pisar la del filtro nuevo
    expect(primera.cancelled).toBe(true);
    await responder(pedidoLista('INACTIVO'), [PORVENIR]);

    expect((await filas())?.map((fila) => fila[0])).toEqual(['Canchas El Porvenir']);
  });

  it('CA5: sin el rol, muestra ERR-GEN-06 tal como llega, sin tabla', async () => {
    await abrir();
    const sinPermiso = 'No tiene permiso para realizar esta acción.';
    await responder(
      pedidoLista(),
      { errores: [{ codigo: 'ERR-GEN-06', mensaje: sinPermiso }] },
      403,
    );

    expect(aviso()).toBe(sinPermiso);
    expect(await filas()).toBeNull();
  });

  it('AG-10: si la lista no llega (sin conexión o 500), muestra ERR-GEN-07; al cambiar de filtro se borra el aviso', async () => {
    await abrir();
    await responder(pedidoLista(), null, 500);

    expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
    expect(await filas()).toBeNull();

    await (await filtro('Activos')).select();
    expect(aviso()).toBeNull();
    await responder(pedidoLista('ACTIVO'), [GOL_CENTER]);
    expect(await filas()).toHaveLength(1);
  });

  it('AG-09 (respaldo de P7 mientras no exista INF-ESC-04): una lista vacía muestra la tabla sin filas', async () => {
    await abrir();
    await responder(pedidoLista(), []);

    expect(await filas()).toEqual([]);
    expect(aviso()).toBeNull();
  });
});
