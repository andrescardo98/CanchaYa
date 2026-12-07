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

  /** Responde una consulta de la carga con un error del backend en el formato RespuestaError. */
  function fallar(url: string, status: number, codigo: string, mensaje: string) {
    backend.expectOne(url).flush({ errores: [{ codigo, mensaje }] }, { status, statusText: 'Error' });
  }

  function sinListaNiFormulario() {
    expect(pagina.querySelector('.lista')).toBeNull();
    expect(pagina.querySelector('form')).toBeNull();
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

  describe('errores al abrir (P2): manda el de la lista, sin importar cuál respuesta llegue primero', () => {
    const sinPermiso = 'No tiene permiso para gestionar las canchas de este escenario.';
    const sinPermisoEscenario = 'No tiene permiso para modificar este escenario.';

    it('CA3 (P2): al abrir un escenario que no existe muestra ERR-CAN-01, no ERR-ESC-06', () => {
      const noExiste = 'El escenario al que quiere agregar la cancha no existe.';
      fallar(URL_ESCENARIO, 404, 'ERR-ESC-06', 'El escenario no existe o no está disponible.');
      fallar(URL_CANCHAS, 404, 'ERR-CAN-01', noExiste);
      backend.expectOne(URL_TIPOS).flush(TIPOS);
      harness.detectChanges();

      expect(texto('.aviso')).toBe(noExiste);
      sinListaNiFormulario();
    });

    it('CA4 (P2): al abrir sin ser el propietario muestra ERR-CAN-02 aunque ERR-ESC-07 llegue primero', () => {
      fallar(URL_ESCENARIO, 403, 'ERR-ESC-07', sinPermisoEscenario);
      fallar(URL_CANCHAS, 403, 'ERR-CAN-02', sinPermiso);
      backend.expectOne(URL_TIPOS).flush(TIPOS);
      harness.detectChanges();

      expect(texto('.aviso')).toBe(sinPermiso);
      sinListaNiFormulario();
    });

    it('CA4 (P2): al abrir sin ser el propietario muestra ERR-CAN-02 aunque ERR-ESC-07 llegue después', () => {
      backend.expectOne(URL_TIPOS).flush(TIPOS);
      fallar(URL_CANCHAS, 403, 'ERR-CAN-02', sinPermiso);
      fallar(URL_ESCENARIO, 403, 'ERR-ESC-07', sinPermisoEscenario);
      harness.detectChanges();

      expect(texto('.aviso')).toBe(sinPermiso);
      sinListaNiFormulario();
    });

    it('P2: si solo falla el encabezado, muestra su error', () => {
      fallar(URL_ESCENARIO, 404, 'ERR-ESC-06', 'El escenario no existe o no está disponible.');
      backend.expectOne(URL_CANCHAS).flush(CANCHAS);
      backend.expectOne(URL_TIPOS).flush(TIPOS);
      harness.detectChanges();

      expect(texto('.aviso')).toBe('El escenario no existe o no está disponible.');
      sinListaNiFormulario();
    });

    it('AG-10: si falla sin un error del backend muestra ERR-GEN-07', () => {
      backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
      backend.expectOne(URL_CANCHAS).error(new ProgressEvent('error'));
      backend.expectOne(URL_TIPOS).flush(TIPOS);
      harness.detectChanges();

      expect(texto('.aviso')).toBe(mensajes.texto('ERR-GEN-07'));
      sinListaNiFormulario();
    });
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

    describe('al registrar', () => {
      const registrada = 'La cancha se registró correctamente.';

      /** Llena el formulario con datos válidos; el nombre está libre (CA8). */
      async function llenar() {
        escribir('nombre', ' Cancha 5 ');
        consultaNombre('Cancha 5').flush({ disponible: true });
        const tipo = await selectorTipo();
        await tipo.open();
        await tipo.clickOptions({ text: 'Fútbol 7' });
        escribir('precioHora', '95000.50');
      }

      function envio() {
        return backend.expectOne((p) => p.method === 'POST' && p.url === URL_CANCHAS);
      }

      function recargaLista() {
        return backend.expectOne((p) => p.method === 'GET' && p.url === URL_CANCHAS);
      }

      /** Responde el POST con un error del backend en el formato RespuestaError. */
      function responderError(status: number, errores: { codigo: string; campo?: string; mensaje: string }[]) {
        envio().flush({ errores }, { status, statusText: 'Error' });
        harness.detectChanges();
      }

      function aviso(): string | undefined {
        return texto('.nueva-cancha .aviso');
      }

      it('CA1: envía los datos, muestra EXI-CAN-01, limpia el formulario y actualiza la lista', async () => {
        await llenar();
        registrar();

        const peticion = envio();
        // El nombre sin espacios sobrantes (AG-06) y el precio como número; sin id ni estado
        expect(peticion.request.body).toEqual({ nombre: 'Cancha 5', tipoCanchaId: 't7', precioHora: 95000.5 });
        peticion.flush({ codigo: 'EXI-CAN-01', mensaje: registrada, id: 'c5' }, { status: 201, statusText: 'Created' });

        const nueva: Cancha = {
          id: 'c5',
          nombre: 'Cancha 5',
          tipoCanchaId: 't7',
          precioHora: 95000.5,
          estado: 'DISPONIBLE',
        };
        recargaLista().flush([...CANCHAS, nueva]);
        harness.detectChanges();

        expect(texto('.nueva-cancha .exito')).toBe(registrada);
        expect(texto('.lista h2')).toBe('4 canchas');
        expect(filas().at(-1)).toEqual(['Cancha 5', 'Fútbol 7', `$${ESPACIO_FIJO}95.001`, 'Disponible']);
        // Limpio y sin mensajes de error: los campos quedan como si no se hubieran tocado
        expect(campo('nombre').value).toBe('');
        expect(campo('precioHora').value).toBe('');
        expect(await (await selectorTipo()).getValueText()).toBe('Seleccione…');
        expect(pagina.querySelector('.nueva-cancha mat-error')).toBeNull();
      });

      it('CA1: el mensaje de éxito se quita al registrar otra vez', async () => {
        await llenar();
        registrar();
        envio().flush({ codigo: 'EXI-CAN-01', mensaje: registrada, id: 'c5' }, { status: 201, statusText: 'Created' });
        recargaLista().flush(CANCHAS);
        harness.detectChanges();

        registrar();
        expect(pagina.querySelector('.nueva-cancha .exito')).toBeNull();
      });

      it('no envía dos veces mientras espera la respuesta', async () => {
        await llenar();
        registrar();
        registrar();

        envio().flush({ codigo: 'EXI-CAN-01', mensaje: registrada, id: 'c5' }, { status: 201, statusText: 'Created' });
        recargaLista().flush(CANCHAS);
      });

      it('CA2: un 400 pone cada mensaje junto al campo que trae', async () => {
        await llenar();
        registrar();
        responderError(400, [
          { codigo: 'ERR-GEN-03', campo: 'nombre', mensaje: 'El campo nombre debe tener entre 1 y 50 caracteres.' },
          { codigo: 'ERR-GEN-02', campo: 'precioHora', mensaje: 'El campo precio por hora no tiene un formato válido.' },
        ]);

        expect(error('nombre')).toBe('El campo nombre debe tener entre 1 y 50 caracteres.');
        expect(error('precioHora')).toBe('El campo precio por hora no tiene un formato válido.');
        expect(aviso()).toBeUndefined();
      });

      it('CA3: si el escenario no existe muestra ERR-CAN-01 en el aviso', async () => {
        const noExiste = 'El escenario al que quiere agregar la cancha no existe.';
        await llenar();
        registrar();
        responderError(404, [{ codigo: 'ERR-CAN-01', mensaje: noExiste }]);

        expect(aviso()).toBe(noExiste);
      });

      it('CA4: si no es el propietario muestra ERR-CAN-02 en el aviso', async () => {
        const sinPermiso = 'No tiene permiso para gestionar las canchas de este escenario.';
        await llenar();
        registrar();
        responderError(403, [{ codigo: 'ERR-CAN-02', mensaje: sinPermiso }]);

        expect(aviso()).toBe(sinPermiso);
      });

      it('CA5: si el nombre ya existe muestra ERR-CAN-03 junto al nombre y conserva lo escrito (AG-04)', async () => {
        const yaExiste = 'Ya existe una cancha llamada Cancha 5 en este escenario.';
        await llenar();
        registrar();
        responderError(422, [{ codigo: 'ERR-CAN-03', mensaje: yaExiste }]);

        expect(error('nombre')).toBe(yaExiste);
        expect(campo('nombre').value).toBe(' Cancha 5 ');
        expect(campo('precioHora').value).toBe('95000.50');
        expect(await (await selectorTipo()).getValueText()).toBe('Fútbol 7');
        expect(aviso()).toBeUndefined();
      });

      it('CA6: si el tipo no existe muestra ERR-CAN-04 junto al tipo', async () => {
        const tipoNoExiste = 'El tipo de cancha seleccionado no existe. Elija un tipo de la lista.';
        await llenar();
        registrar();
        responderError(422, [{ codigo: 'ERR-CAN-04', mensaje: tipoNoExiste }]);

        expect(error('tipoCanchaId')).toBe(tipoNoExiste);
      });

      it('CA7: si el backend responde ERR-CAN-05 lo muestra junto al precio', async () => {
        const precioInvalido = 'El precio por hora debe ser mayor que cero.';
        await llenar();
        registrar();
        responderError(422, [{ codigo: 'ERR-CAN-05', mensaje: precioInvalido }]);

        expect(error('precioHora')).toBe(precioInvalido);
      });

      it('AG-10: si falla sin un error del backend muestra ERR-GEN-07 en el aviso', async () => {
        await llenar();
        registrar();
        envio().error(new ProgressEvent('error'));
        harness.detectChanges();

        expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
      });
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
