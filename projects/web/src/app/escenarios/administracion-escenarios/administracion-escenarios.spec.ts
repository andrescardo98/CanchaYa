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
      ['Canchas El Porvenir', 'Rionegro', 'Carolina Ospina', mensajes.estado('INACTIVO'), 'Activar'],
      ['Gol Center Marinilla', 'Marinilla', 'Hernán Giraldo', mensajes.estado('ACTIVO'), 'Inactivar'],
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
      ['Canchas El Porvenir', 'Rionegro', 'Carolina Ospina', mensajes.estado('INACTIVO'), 'Activar'],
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

  describe('activar o inactivar', () => {
    const ACTIVADO = 'El escenario Canchas El Porvenir quedó en estado Activo.';
    const INACTIVADO = 'El escenario Gol Center Marinilla quedó en estado Inactivo.';

    function exito() {
      return pagina.querySelector('.exito')?.textContent?.trim() ?? null;
    }

    /** El botón de la fila n (desde 0). */
    function boton(fila: number) {
      return pagina.querySelectorAll<HTMLButtonElement>('tr.mat-mdc-row button')[fila];
    }

    async function pulsar(fila: number) {
      boton(fila).click();
      await harness.fixture.whenStable();
      harness.detectChanges();
    }

    function pedidoCambio(id: string) {
      return backend.expectOne(`${URL_ESCENARIOS}/${id}/estado`);
    }

    async function responderCambio(
      peticion: ReturnType<typeof pedidoCambio>,
      cuerpo: object | null,
      estado = 200,
    ) {
      peticion.flush(cuerpo, { status: estado, statusText: '' });
      await harness.fixture.whenStable();
      harness.detectChanges();
    }

    it('CA2: «Activar» en un escenario INACTIVO envía ACTIVO; la fila queda Activo con «Inactivar» y se muestra EXI-ESC-03', async () => {
      await abrir();
      await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);

      expect(boton(0).textContent?.trim()).toBe('Activar');
      await pulsar(0);
      const peticion = pedidoCambio('e1');
      expect(peticion.request.method).toBe('PATCH');
      expect(peticion.request.body).toEqual({ estado: 'ACTIVO' });
      await responderCambio(peticion, { codigo: 'EXI-ESC-03', mensaje: ACTIVADO, id: 'e1', estado: 'ACTIVO' });

      expect(exito()).toBe(ACTIVADO);
      expect(aviso()).toBeNull();
      // P4: con «Todos» la fila se queda, con el estado que respondió el backend, sin volver a pedir la lista
      expect((await filas())?.[0]).toEqual([
        'Canchas El Porvenir',
        'Rionegro',
        'Carolina Ospina',
        mensajes.estado('ACTIVO'),
        'Inactivar',
      ]);
      backend.expectNone(URL_ESCENARIOS);
    });

    it('CA3: «Inactivar» en un escenario ACTIVO envía INACTIVO; la fila queda Inactivo con «Activar» y se muestra EXI-ESC-03', async () => {
      await abrir();
      await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);

      expect(boton(1).textContent?.trim()).toBe('Inactivar');
      await pulsar(1);
      const peticion = pedidoCambio('e2');
      expect(peticion.request.body).toEqual({ estado: 'INACTIVO' });
      await responderCambio(peticion, { codigo: 'EXI-ESC-03', mensaje: INACTIVADO, id: 'e2', estado: 'INACTIVO' });

      expect(exito()).toBe(INACTIVADO);
      expect((await filas())?.[1]).toEqual([
        'Gol Center Marinilla',
        'Marinilla',
        'Hernán Giraldo',
        mensajes.estado('INACTIVO'),
        'Activar',
      ]);
    });

    it('CA1: la fila sale de la tabla si ya no coincide con el filtro', async () => {
      await abrir();
      await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);
      await (await filtro('Inactivos')).select();
      await responder(pedidoLista('INACTIVO'), [PORVENIR]);

      await pulsar(0);
      await responderCambio(pedidoCambio('e1'), {
        codigo: 'EXI-ESC-03',
        mensaje: ACTIVADO,
        id: 'e1',
        estado: 'ACTIVO',
      });

      // Con «Inactivos» la tabla no puede mostrar un escenario ACTIVO; el aviso dice cuál cambió
      expect(exito()).toBe(ACTIVADO);
      expect(await filas()).toEqual([]);
      backend.expectNone(URL_ESCENARIOS);
    });

    it.each([
      ['CA4', 'ERR-ESC-06', 404, 'El escenario no existe o no está disponible.'],
      ['CA5', 'ERR-ESC-08', 403, 'Solo el administrador del sistema puede activar o inactivar escenarios.'],
      ['CA6', 'ERR-ESC-09', 422, 'El escenario ya se encuentra en estado Activo.'],
      [
        'CA7',
        'ERR-ESC-14',
        422,
        'No se puede inactivar el escenario porque tiene reservas confirmadas futuras en sus canchas.',
      ],
    ])('%s: con %s (%i) muestra el mensaje tal como llega y la fila no cambia', async (_ca, codigo, estado, mensaje) => {
      await abrir();
      await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);
      const antes = await filas();

      await pulsar(1);
      await responderCambio(pedidoCambio('e2'), { errores: [{ codigo, mensaje }] }, estado);

      expect(aviso()).toBe(mensaje);
      expect(exito()).toBeNull();
      expect(await filas()).toEqual(antes);
      expect(boton(1).disabled).toBe(false);
    });

    it('AG-10: si el cambio no recibe respuesta (status 0), muestra ERR-GEN-07 y la fila no cambia', async () => {
      await abrir();
      await responder(pedidoLista(), [PORVENIR]);

      await pulsar(0);
      pedidoCambio('e1').error(new ProgressEvent('error'), { status: 0, statusText: '' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
      expect(boton(0).textContent?.trim()).toBe('Activar');
    });

    it('deshabilita el botón de la fila mientras espera; los de las demás filas siguen activos', async () => {
      await abrir();
      await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);

      await pulsar(0);
      expect(boton(0).disabled).toBe(true);
      expect(boton(1).disabled).toBe(false);

      await responderCambio(pedidoCambio('e1'), {
        codigo: 'EXI-ESC-03',
        mensaje: ACTIVADO,
        id: 'e1',
        estado: 'ACTIVO',
      });
      expect(boton(0).disabled).toBe(false);
    });

    it('cada acción borra el aviso anterior: un cambio borra el error y un filtro borra el éxito', async () => {
      await abrir();
      await responder(pedidoLista(), [PORVENIR, GOL_CENTER]);

      await pulsar(1);
      await responderCambio(
        pedidoCambio('e2'),
        { errores: [{ codigo: 'ERR-ESC-14', mensaje: 'Tiene reservas futuras.' }] },
        422,
      );
      expect(aviso()).not.toBeNull();

      await pulsar(0);
      expect(aviso()).toBeNull();
      await responderCambio(pedidoCambio('e1'), {
        codigo: 'EXI-ESC-03',
        mensaje: ACTIVADO,
        id: 'e1',
        estado: 'ACTIVO',
      });
      expect(exito()).toBe(ACTIVADO);

      await (await filtro('Activos')).select();
      expect(exito()).toBeNull();
      await responder(pedidoLista('ACTIVO'), [GOL_CENTER]);
    });
  });
});
