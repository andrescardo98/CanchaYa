import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeEsCo from '@angular/common/locales/es-CO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { MensajesService } from '../../core/mensajes.service';
import { Cancha, TipoCancha } from '../canchas.service';
import { CanchasEscenario } from './canchas-escenario';

const ESCENARIO_ID = '6f1c2a34-0000-4000-8000-000000000001';
const URL_ESCENARIO = `${environment.apiUrl}/escenarios/${ESCENARIO_ID}`;
const URL_CANCHAS = `${URL_ESCENARIO}/canchas`;
const URL_TIPOS = `${environment.apiUrl}/tipos-cancha`;
const URL_NOMBRE_DISPONIBLE = `${URL_CANCHAS}/nombre-disponible`;
const ESPACIO_FIJO = String.fromCharCode(0xa0);

const TIPOS: TipoCancha[] = [
  { id: 't5', codigo: 'F5', nombre: 'Fútbol 5', capacidadJugadores: 10 },
  { id: 't7', codigo: 'F7', nombre: 'Fútbol 7', capacidadJugadores: 14 },
];

const CANCHAS: Cancha[] = [
  { id: 'c1', nombre: 'Cancha 1', tipoCanchaId: 't5', precioHora: 80000, estado: 'DISPONIBLE' },
  { id: 'c3', nombre: 'Cancha 3', tipoCanchaId: 't7', precioHora: 120000, estado: 'DISPONIBLE' },
  { id: 'c4', nombre: 'Cancha 4', tipoCanchaId: 't5', precioHora: 75000, estado: 'INACTIVA' },
];

const ESCENARIO = { id: ESCENARIO_ID, nombre: 'Sintéticas San Antonio', estado: 'ACTIVO' };

// El backend (CanchaController y EscenarioController) lo reemplaza HttpTestingController. La ruta se
// declara aquí sin el sesionGuard de /mis-escenarios: eso lo revisa app.routes.spec.ts.
describe('CanchasEscenario', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let pagina: HTMLElement;

  beforeEach(async () => {
    registerLocaleData(localeEsCo);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mis-escenarios/:escenarioId/canchas', component: CanchasEscenario },
          { path: 'mis-escenarios', children: [] },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'es-CO' },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/mis-escenarios/${ESCENARIO_ID}/canchas`);
    pagina = harness.routeNativeElement!;
  });

  afterEach(() => backend.verify());

  /** Responde las tres consultas que hace la pantalla al abrir. */
  function cargar(canchas: Cancha[] = CANCHAS) {
    backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
    backend.expectOne(URL_CANCHAS).flush(canchas);
    backend.expectOne(URL_TIPOS).flush(TIPOS);
    harness.detectChanges();
  }

  /** Si una consulta falla, forkJoin cancela las que siguen pendientes: no se esperan datos que no se van a mostrar. */
  function canceladas(...urls: string[]) {
    for (const url of urls) {
      expect(backend.expectOne(url).cancelled, url).toBe(true);
    }
  }

  function texto(selector: string): string | undefined {
    return pagina.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function filas(): string[][] {
    return [...pagina.querySelectorAll('tr[mat-row]')].map((fila) =>
      [...fila.querySelectorAll('td')].map((celda) => celda.textContent!.trim()),
    );
  }

  it('P2: muestra el nombre y el estado del escenario en el encabezado', () => {
    cargar();

    expect(texto('.escenario__nombre')).toBe('Sintéticas San Antonio');
    expect(texto('.escenario .etiqueta')).toBe(mensajes.estado('ACTIVO'));
  });

  it('CA1: muestra la lista con el nombre, el tipo, el precio en pesos y el estado, sin el id', () => {
    cargar();

    expect(texto('.lista h2')).toBe('3 canchas');
    expect(filas()).toEqual([
      ['Cancha 1', 'Fútbol 5', `$${ESPACIO_FIJO}80.000`, 'Disponible'],
      ['Cancha 3', 'Fútbol 7', `$${ESPACIO_FIJO}120.000`, 'Disponible'],
      ['Cancha 4', 'Fútbol 5', `$${ESPACIO_FIJO}75.000`, 'Inactiva'],
    ]);
    // AG-14: el id no se muestra
    expect(pagina.textContent).not.toContain('c1');
  });

  it('CA1: con una sola cancha el título va en singular', () => {
    cargar([CANCHAS[0]]);
    expect(texto('.lista h2')).toBe('1 cancha');
  });

  it('CA1: sin canchas el título dice «0 canchas»', () => {
    cargar([]);
    expect(texto('.lista h2')).toBe('0 canchas');
    expect(filas()).toEqual([]);
  });

  it('el enlace «Mis escenarios» lleva a /mis-escenarios (P1)', () => {
    cargar();
    expect(pagina.querySelector('a.volver')?.getAttribute('href')).toBe('/mis-escenarios');
  });

  it('CA3 (P2): si el escenario no existe muestra ERR-ESC-06 tal como llega, sin lista ni formulario', () => {
    const noExiste = 'El escenario no existe.';
    backend
      .expectOne(URL_ESCENARIO)
      .flush({ errores: [{ codigo: 'ERR-ESC-06', mensaje: noExiste }] }, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    canceladas(URL_CANCHAS, URL_TIPOS);

    expect(texto('.aviso')).toBe(noExiste);
    expect(pagina.querySelector('.lista')).toBeNull();
    expect(pagina.querySelector('form')).toBeNull();
  });

  it('CA4: si no es el propietario muestra ERR-CAN-02 tal como llega, sin lista ni formulario', () => {
    const sinPermiso = 'No tiene permiso para gestionar las canchas de este escenario.';
    backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
    backend
      .expectOne(URL_CANCHAS)
      .flush({ errores: [{ codigo: 'ERR-CAN-02', mensaje: sinPermiso }] }, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    canceladas(URL_TIPOS);

    expect(texto('.aviso')).toBe(sinPermiso);
    expect(pagina.querySelector('.lista')).toBeNull();
  });

  it('AG-10: si falla sin un error del backend muestra ERR-GEN-07', () => {
    backend.expectOne(URL_ESCENARIO).error(new ProgressEvent('error'));
    harness.detectChanges();
    canceladas(URL_CANCHAS, URL_TIPOS);

    expect(texto('.aviso')).toBe(mensajes.texto('ERR-GEN-07'));
  });

  describe('formulario «Nueva cancha»', () => {
    beforeEach(() => cargar());

    function campo(nombre: string): HTMLInputElement {
      return pagina.querySelector(`input[formcontrolname="${nombre}"]`)!;
    }

    /** El mensaje de error del mat-form-field que contiene el campo. */
    function error(nombre: string): string | undefined {
      return pagina
        .querySelector(`[formcontrolname="${nombre}"]`)!
        .closest('mat-form-field')!
        .querySelector('mat-error')
        ?.textContent?.trim();
    }

    /** Escribe y sale del campo (AG-02). */
    function escribir(nombre: string, valor: string) {
      const input = campo(nombre);
      input.value = valor;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      harness.detectChanges();
    }

    function registrar() {
      pagina.querySelector<HTMLButtonElement>('form button[type="submit"]')!.click();
      harness.detectChanges();
    }

    function selectorTipo() {
      return TestbedHarnessEnvironment.loader(harness.fixture).getHarness(
        MatSelectHarness.with({ selector: '[formcontrolname="tipoCanchaId"]' }),
      );
    }

    /** CA8: la consulta que hace la pantalla al salir del nombre. */
    function consultaNombre(nombre: string) {
      return backend.expectOne((p) => p.url === URL_NOMBRE_DISPONIBLE && p.params.get('nombre') === nombre);
    }

    it('CA2: con el formulario vacío no envía nada y muestra ERR-GEN-01 en los tres campos a la vez', () => {
      registrar();

      expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));
      expect(error('tipoCanchaId')).toBe(mensajes.obligatorio('tipoCanchaId'));
      expect(error('precioHora')).toBe(mensajes.obligatorio('precioHora'));
      backend.expectNone(URL_CANCHAS);
    });

    it('CA9: al salir del nombre muestra ERR-GEN-01 si solo tiene espacios y ERR-GEN-03 si pasa de 50 caracteres', () => {
      escribir('nombre', '   ');
      expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));

      escribir('nombre', 'C'.repeat(51));
      expect(error('nombre')).toBe(mensajes.longitud('nombre', 1, 50));
    });

    it('CA9: al salir del precio muestra ERR-GEN-01 si está vacío y ERR-GEN-02 si no cumple el formato', () => {
      escribir('precioHora', '');
      expect(error('precioHora')).toBe(mensajes.obligatorio('precioHora'));

      for (const valor of ['80.5.0', '123456789', '80000.123', 'ochenta mil', '80.000,00']) {
        escribir('precioHora', valor);
        expect(error('precioHora'), valor).toBe(mensajes.formatoInvalido('precioHora'));
      }

      escribir('precioHora', '80000.50');
      expect(error('precioHora')).toBeUndefined();
    });

    it('CA9: al salir del tipo sin elegir uno muestra ERR-GEN-01', async () => {
      const tipo = await selectorTipo();
      await tipo.focus();
      await tipo.blur();
      harness.detectChanges();

      expect(error('tipoCanchaId')).toBe(mensajes.obligatorio('tipoCanchaId'));
    });

    it('CA7: un precio menor o igual a cero muestra ERR-CAN-05 al salir del campo y no se envía', () => {
      for (const valor of ['0', '0.00', '-5']) {
        escribir('precioHora', valor);
        expect(error('precioHora'), valor).toBe(mensajes.texto('ERR-CAN-05'));
      }

      registrar();
      backend.expectNone(URL_CANCHAS);
    });

    it('CA10: el selector lista los tipos del catálogo por su nombre, sin opciones para crear ni editar', async () => {
      const tipo = await selectorTipo();
      await tipo.open();
      const opciones = await tipo.getOptions();

      expect(await Promise.all(opciones.map((o) => o.getText()))).toEqual(['Fútbol 5', 'Fútbol 7']);
    });

    describe('CA8: nombre repetido al salir del campo', () => {
      const yaExiste = 'Ya existe una cancha llamada Cancha 1 en este escenario.';

      it('muestra ERR-CAN-03 junto al nombre tal como llega', () => {
        escribir('nombre', ' Cancha 1 ');
        consultaNombre('Cancha 1').flush({ disponible: false, codigo: 'ERR-CAN-03', mensaje: yaExiste });
        harness.detectChanges();

        expect(error('nombre')).toBe(yaExiste);
      });

      it('no muestra nada si el nombre está libre o si la consulta falla', () => {
        escribir('nombre', 'Cancha 5');
        consultaNombre('Cancha 5').flush({ disponible: true });
        harness.detectChanges();
        expect(error('nombre')).toBeUndefined();

        escribir('nombre', 'Cancha 6');
        consultaNombre('Cancha 6').error(new ProgressEvent('error'));
        harness.detectChanges();
        expect(error('nombre')).toBeUndefined();
      });

      it('no consulta si el nombre no pasó ERR-GEN-01 y 03', () => {
        escribir('nombre', '  ');
        escribir('nombre', 'C'.repeat(51));

        backend.expectNone((p) => p.url === URL_NOMBRE_DISPONIBLE);
      });

      it('ignora la respuesta si el usuario ya cambió el nombre', () => {
        escribir('nombre', 'Cancha 1');
        const consulta = consultaNombre('Cancha 1');
        const input = campo('nombre');
        input.value = 'Cancha 9';
        input.dispatchEvent(new Event('input'));

        consulta.flush({ disponible: false, codigo: 'ERR-CAN-03', mensaje: yaExiste });
        harness.detectChanges();

        expect(error('nombre')).toBeUndefined();
      });

      it('el mensaje se quita al cambiar el nombre', () => {
        escribir('nombre', 'Cancha 1');
        consultaNombre('Cancha 1').flush({ disponible: false, codigo: 'ERR-CAN-03', mensaje: yaExiste });
        harness.detectChanges();

        const input = campo('nombre');
        input.value = 'Cancha 10';
        input.dispatchEvent(new Event('input'));
        harness.detectChanges();

        expect(error('nombre')).toBeUndefined();
      });
    });
  });
});
