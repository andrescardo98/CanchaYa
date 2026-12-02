import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatRadioGroupHarness } from '@angular/material/radio/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { MensajesService } from '../../core/mensajes.service';

const URL_USUARIOS = `${environment.apiUrl}/usuarios`;
const URL_CORREO_DISPONIBLE = `${environment.apiUrl}/usuarios/correo-disponible`;
const CUENTA_CREADA = 'Su cuenta se creó correctamente. Inicie sesión para continuar.';
const CORREO_REGISTRADO = 'Ya existe una cuenta registrada con este correo electrónico.';

// El backend (UsuarioController) lo reemplaza HttpTestingController; las rutas son las reales de app.routes.ts.
// Las piezas de Material (selector, casilla, opciones de rol) se manejan con sus harnesses de prueba.
describe('Registro', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let material: HarnessLoader;
  let pagina: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/registro');
    harness.detectChanges();
    pagina = harness.routeNativeElement!;
    material = TestbedHarnessEnvironment.loader(harness.fixture);
  });

  afterEach(() => backend.verify());

  function campo(nombre: string): HTMLInputElement {
    return pagina.querySelector(`input[formcontrolname="${nombre}"]`)!;
  }

  /** El mat-form-field que contiene el campo, para leer su mensaje de error o su ayuda. */
  function caja(nombre: string): HTMLElement {
    return pagina.querySelector(`[formcontrolname="${nombre}"]`)!.closest('mat-form-field')!;
  }

  function error(nombre: string): string | undefined {
    return caja(nombre).querySelector('mat-error')?.textContent?.trim();
  }

  function ayuda(nombre: string): string | undefined {
    return caja(nombre).querySelector('mat-hint')?.textContent?.trim();
  }

  /** Escribe y sale del campo (AG-02). */
  function escribir(nombre: string, valor: string) {
    const input = campo(nombre);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    harness.detectChanges();
  }

  /** CA8: responde la consulta de correo-disponible que hace la pantalla al salir del correo. */
  function responderCorreo(correo: string, respuesta: object) {
    backend
      .expectOne((p) => p.url === URL_CORREO_DISPONIBLE && p.params.get('correoElectronico') === correo)
      .flush(respuesta);
    harness.detectChanges();
  }

  function selector(nombre: string) {
    return material.getHarness(MatSelectHarness.with({ selector: `[formcontrolname="${nombre}"]` }));
  }

  async function elegirTipo(nombre: string) {
    const selector = await material.getHarness(MatSelectHarness.with({ selector: '[formcontrolname="tipoDocumento"]' }));
    await selector.open();
    await selector.clickOptions({ text: nombre });
    harness.detectChanges();
  }

  async function casillaAcudiente(): Promise<MatCheckboxHarness | null> {
    return material.getHarnessOrNull(MatCheckboxHarness);
  }

  /** Deja el formulario completo y válido, como lo llenaría un jugador con cédula. */
  async function llenar() {
    escribir('nombre', 'Santiago Ramírez');
    escribir('correoElectronico', 'santiago@correo.com');
    responderCorreo('santiago@correo.com', { disponible: true });
    escribir('contrasena', 'Clave123');
    await elegirTipo('Cédula de ciudadanía (CC)');
    escribir('numeroDocumento', '1036123456');
    escribir('numeroCelular', '3001234567');
  }

  async function elegirIndicativo(pais: RegExp) {
    const indicativo = await selector('indicativo');
    await indicativo.open();
    await indicativo.clickOptions({ text: pais });
    harness.detectChanges();
  }

  /** ERR-GEN-02 del número sin indicativo (P3 de HU1-formato-celular). */
  function formatoCelularSinIndicativo(): string {
    return mensajes.texto(
      'ERR-GEN-02',
      mensajes.nombreCampo('numeroCelular'),
      mensajes.formatoEsperado('numeroCelularSinIndicativo'),
    );
  }

  function enviar() {
    pagina.querySelector('form')!.dispatchEvent(new Event('submit'));
    harness.detectChanges();
  }

  /** Responde POST /api/usuarios con un error, en el formato RespuestaError. */
  async function responderError(status: number, errores: { codigo: string; campo?: string; mensaje: string }[]) {
    backend.expectOne(URL_USUARIOS).flush({ errores }, { status, statusText: 'Error' });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** El mensaje junto a las opciones de rol o junto a la casilla del acudiente, que no son un mat-form-field. */
  function errorEn(selector: string): string | undefined {
    return pagina.querySelector(`${selector} mat-error`)?.textContent?.trim();
  }

  function aviso(): string | undefined {
    return pagina.querySelector('[role="alert"]')?.textContent?.trim();
  }

  it('el título de la pantalla es «Crear cuenta», como en el prototipo', () => {
    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Crear cuenta');
  });

  it('el enlace «Inicie sesión» lleva a la pantalla de inicio de sesión (HU2)', async () => {
    const enlace = [...pagina.querySelectorAll('a')].find((a) => a.textContent?.includes('Inicie sesión'))!;
    expect(enlace.closest('p')?.textContent?.trim()).toBe('¿Ya tiene cuenta? Inicie sesión');

    enlace.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/iniciar-sesion');
  });

  describe('CA5: rol', () => {
    it('CA5: solo ofrece Jugador y Administrador de cancha', async () => {
      const opciones = await (await material.getHarness(MatRadioGroupHarness)).getRadioButtons();
      const valores = await Promise.all(opciones.map((opcion) => opcion.getValue()));
      expect(valores).toEqual(['JUGADOR', 'ADMINISTRADOR_CANCHA']);
    });

    it('P9: Jugador queda marcado al abrir la pantalla', async () => {
      const grupo = await material.getHarness(MatRadioGroupHarness);
      expect(await grupo.getCheckedValue()).toBe('JUGADOR');
    });
  });

  describe('CA6: un dato correcto no muestra mensaje al salir del campo', () => {
    const correctos: [string, string][] = [
      ['nombre', 'Santiago Ramírez'],
      ['correoElectronico', 'santiago@correo.com'],
      ['contrasena', 'Clave123'],
      ['numeroDocumento', '1036123456'],
      ['numeroCelular', '3001234567'],
    ];

    for (const [nombre, valor] of correctos) {
      it(`CA6: ${nombre}`, () => {
        escribir(nombre, valor);
        if (nombre === 'correoElectronico') {
          responderCorreo(valor, { disponible: true });
        }
        expect(error(nombre)).toBeUndefined();
      });
    }

    it('CA6: un correo con espacios en los extremos es correcto (AG-06)', () => {
      escribir('correoElectronico', '  santiago@correo.com ');
      responderCorreo('santiago@correo.com', { disponible: true });
      expect(error('correoElectronico')).toBeUndefined();
    });
  });

  describe('CA7: un dato incorrecto muestra su mensaje junto al campo al salir de él', () => {
    it('CA7: un campo vacío o solo con espacios muestra ERR-GEN-01', () => {
      for (const nombre of ['nombre', 'correoElectronico', 'contrasena', 'numeroDocumento', 'numeroCelular']) {
        escribir(nombre, '   ');
        expect(error(nombre), nombre).toBe(mensajes.obligatorio(nombre));
      }
    });

    it('CA7: sin tipo de documento muestra ERR-GEN-01 al salir del selector', async () => {
      const tipo = await selector('tipoDocumento');
      await tipo.blur();
      harness.detectChanges();
      expect(error('tipoDocumento')).toBe(mensajes.obligatorio('tipoDocumento'));
    });

    it('CA7: un nombre con números muestra ERR-GEN-02', () => {
      escribir('nombre', 'Santiago 3');
      expect(error('nombre')).toBe(mensajes.formatoInvalido('nombre'));
    });

    it('CA7: un nombre de más de 100 caracteres muestra ERR-GEN-03', () => {
      escribir('nombre', 'a'.repeat(101));
      expect(error('nombre')).toBe(mensajes.longitud('nombre', 1, 100));
    });

    it('CA7: un correo sin formato muestra ERR-GEN-02', () => {
      escribir('correoElectronico', 'santiago.correo.com');
      expect(error('correoElectronico')).toBe(mensajes.formatoInvalido('correoElectronico'));
    });

    it('CA7: un correo de más de 150 caracteres muestra ERR-GEN-03', () => {
      escribir('correoElectronico', `${'a'.repeat(140)}@correo.com`);
      expect(error('correoElectronico')).toBe(mensajes.longitud('correoElectronico', 5, 150));
    });

    it('CA7: un número de documento de menos de 5 caracteres muestra ERR-GEN-03 (el formato del tipo lo decide el backend, P3)', () => {
      escribir('numeroDocumento', '1234');
      expect(error('numeroDocumento')).toBe(mensajes.longitud('numeroDocumento', 5, 20));
    });

    it('CA7: un celular con espacios, con + o con letras muestra ERR-GEN-02 con el formato sin indicativo (P3)', () => {
      for (const valor of ['300 123 4567', '+573001234567', '300abc']) {
        escribir('numeroCelular', valor);
        expect(error('numeroCelular'), valor).toBe(formatoCelularSinIndicativo());
      }
    });

    it('CA14: la cantidad de dígitos según el país no se valida aquí: la decide el backend (P2)', () => {
      escribir('numeroCelular', '30012');
      expect(error('numeroCelular')).toBeUndefined();
    });

    it('CA7: un campo que no se ha tocado no muestra mensaje (AG-02)', () => {
      expect(pagina.querySelectorAll('mat-error').length).toBe(0);
    });
  });

  describe('CA8: correo ya registrado al salir del campo', () => {
    it('CA8: si el correo ya está registrado muestra ERR-USU-01 tal como llega, junto al campo', () => {
      escribir('correoElectronico', 'santiago@correo.com');
      responderCorreo('santiago@correo.com', { disponible: false, codigo: 'ERR-USU-01', mensaje: CORREO_REGISTRADO });

      expect(error('correoElectronico')).toBe(CORREO_REGISTRADO);
    });

    it('CA8: si el correo está libre no muestra mensaje', () => {
      escribir('correoElectronico', 'nuevo@correo.com');
      responderCorreo('nuevo@correo.com', { disponible: true });

      expect(error('correoElectronico')).toBeUndefined();
    });

    it('CA8: con un correo vacío o sin formato no consulta al backend: el mensaje es ERR-GEN-01 o 02', () => {
      escribir('correoElectronico', '');
      escribir('correoElectronico', 'santiago.correo.com');

      backend.expectNone((p) => p.url === URL_CORREO_DISPONIBLE);
      expect(error('correoElectronico')).toBe(mensajes.formatoInvalido('correoElectronico'));
    });

    it('CA8: al cambiar el correo se quita ERR-USU-01 hasta volver a consultar', () => {
      escribir('correoElectronico', 'santiago@correo.com');
      responderCorreo('santiago@correo.com', { disponible: false, codigo: 'ERR-USU-01', mensaje: CORREO_REGISTRADO });

      const input = campo('correoElectronico');
      input.value = 'santiago2@correo.com';
      input.dispatchEvent(new Event('input'));
      harness.detectChanges();

      expect(error('correoElectronico')).toBeUndefined();
    });

    it('CA8: si la respuesta llega cuando el correo ya cambió, no marca el correo nuevo', () => {
      escribir('correoElectronico', 'santiago@correo.com');
      const input = campo('correoElectronico');
      input.value = 'otro@correo.com';
      input.dispatchEvent(new Event('input'));

      responderCorreo('santiago@correo.com', { disponible: false, codigo: 'ERR-USU-01', mensaje: CORREO_REGISTRADO });

      expect(error('correoElectronico')).toBeUndefined();
    });

    it('CA8: si la consulta falla no muestra nada; al registrarse el backend vuelve a revisar el correo (CA3)', () => {
      escribir('correoElectronico', 'santiago@correo.com');
      backend
        .expectOne((p) => p.url === URL_CORREO_DISPONIBLE)
        .flush(null, { status: 500, statusText: 'Error' });
      harness.detectChanges();

      expect(error('correoElectronico')).toBeUndefined();
    });
  });

  describe('ayudas de los campos', () => {
    it('AG-13: la contraseña va en un campo oculto y sin botón para verla (P7)', () => {
      expect(campo('contrasena').type).toBe('password');
      expect(caja('contrasena').querySelector('button')).toBeNull();
    });

    it('P2: la ayuda de la contraseña es el texto de ERR-USU-12 del catálogo', () => {
      expect(ayuda('contrasena')).toBe(mensajes.texto('ERR-USU-12'));
    });

    it('CA14: el selector ofrece los nueve países de PAR-USU-13, con su bandera, y Colombia elegida', async () => {
      const indicativo = await selector('indicativo');
      expect(await indicativo.getValueText()).toBe('+57');
      expect(caja('indicativo').querySelector('img')?.getAttribute('src')).toBe('banderas/co.svg');

      await indicativo.open();
      const opciones = await indicativo.getOptions();
      expect(await Promise.all(opciones.map((o) => o.getText()))).toEqual([
        'Colombia +57',
        'Venezuela +58',
        'Ecuador +593',
        'Perú +51',
        'Panamá +507',
        'México +52',
        'Estados Unidos +1',
        'España +34',
        'Argentina +54',
      ]);
    });

    it('CA14: la ayuda del número es el formato del país elegido, tomado del catálogo', async () => {
      expect(campo('numeroCelular').placeholder).toBe('');
      expect(ayuda('numeroCelular')).toBe(`Formato: ${mensajes.formatoEsperado('numeroCelular.CO')}`);

      await elegirIndicativo(/España/);
      expect(ayuda('numeroCelular')).toBe(`Formato: ${mensajes.formatoEsperado('numeroCelular.ES')}`);
      expect(caja('indicativo').querySelector('img')?.getAttribute('src')).toBe('banderas/es.svg');
    });

    it('P1: el número de documento muestra el formato del tipo elegido', async () => {
      expect(ayuda('numeroDocumento')).toBeUndefined();

      await elegirTipo('Cédula de ciudadanía (CC)');
      expect(ayuda('numeroDocumento')).toBe(`Formato: ${mensajes.formatoEsperado('numeroDocumento.CC')}`);

      await elegirTipo('NIT');
      expect(ayuda('numeroDocumento')).toBe(`Formato: ${mensajes.formatoEsperado('numeroDocumento.NIT')}`);
    });
  });

  describe('CA13: declaración del acudiente (P6)', () => {
    it('CA13: la casilla solo aparece cuando el tipo es TI', async () => {
      expect(await casillaAcudiente()).toBeNull();

      await elegirTipo('Tarjeta de identidad (TI)');
      expect(await casillaAcudiente()).not.toBeNull();
    });

    it('CA13: aparece con TI también para el administrador de cancha: ERR-USU-14 lo decide el backend', async () => {
      const grupo = await material.getHarness(MatRadioGroupHarness);
      await grupo.checkRadioButton({ label: /Administrador de cancha/ });
      await elegirTipo('Tarjeta de identidad (TI)');
      expect(await casillaAcudiente()).not.toBeNull();
    });

    it('CA13: si se cambia el tipo, la casilla se oculta y se desmarca', async () => {
      await elegirTipo('Tarjeta de identidad (TI)');
      await (await casillaAcudiente())!.check();

      await elegirTipo('Cédula de ciudadanía (CC)');
      expect(await casillaAcudiente()).toBeNull();

      await elegirTipo('Tarjeta de identidad (TI)');
      expect(await (await casillaAcudiente())!.isChecked()).toBe(false);
    });
  });

  describe('CA1: registro exitoso', () => {
    it('CA1: envía los datos y lleva a «Iniciar sesión» con el mensaje EXI-USU-01', async () => {
      await llenar();
      enviar();

      const peticion = backend.expectOne(URL_USUARIOS);
      expect(peticion.request.method).toBe('POST');
      expect(peticion.request.body).toEqual({
        nombre: 'Santiago Ramírez',
        correoElectronico: 'santiago@correo.com',
        contrasena: 'Clave123',
        tipoDocumento: 'CC',
        numeroDocumento: '1036123456',
        numeroCelular: '+573001234567',
        rol: 'JUGADOR',
        autorizacionAcudiente: false,
      });
      peticion.flush({ codigo: 'EXI-USU-01', mensaje: CUENTA_CREADA }, { status: 201, statusText: 'Created' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      // CA11: la cuenta queda lista para iniciar sesión, sin verificar el correo
      expect(TestBed.inject(Router).url).toBe('/iniciar-sesion');
      expect(harness.routeNativeElement!.querySelector('[role="status"]')?.textContent?.trim()).toBe(CUENTA_CREADA);
    });

    it('CA14: envía el indicativo elegido unido al número, sin espacios', async () => {
      await llenar();
      await elegirIndicativo(/Argentina/);
      escribir('numeroCelular', ' 91123456789 ');
      enviar();

      const peticion = backend.expectOne(URL_USUARIOS);
      expect(peticion.request.body).toMatchObject({ numeroCelular: '+5491123456789' });
      expect(peticion.request.body).not.toHaveProperty('indicativo');
      peticion.flush({ codigo: 'EXI-USU-01', mensaje: CUENTA_CREADA }, { status: 201, statusText: 'Created' });
      await harness.fixture.whenStable();
    });

    it('CA1: envía el rol elegido', async () => {
      await llenar();
      const grupo = await material.getHarness(MatRadioGroupHarness);
      await grupo.checkRadioButton({ label: /Administrador de cancha/ });
      enviar();

      const peticion = backend.expectOne(URL_USUARIOS);
      expect(peticion.request.body).toMatchObject({ rol: 'ADMINISTRADOR_CANCHA' });
      peticion.flush({ codigo: 'EXI-USU-01', mensaje: CUENTA_CREADA }, { status: 201, statusText: 'Created' });
      await harness.fixture.whenStable();
    });

    it('mientras espera la respuesta, el botón queda deshabilitado', async () => {
      await llenar();
      enviar();

      const boton = pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!;
      expect(boton.disabled).toBe(true);
      await responderError(422, [{ codigo: 'ERR-USU-01', mensaje: CORREO_REGISTRADO }]);
      expect(boton.disabled).toBe(false);
    });
  });

  describe('CA2: datos incorrectos', () => {
    it('CA2: al pulsar «Crear cuenta» con el formulario vacío muestra ERR-GEN-01 en cada campo y no envía nada', () => {
      enviar();

      backend.expectNone(URL_USUARIOS);
      const campos = ['nombre', 'correoElectronico', 'contrasena', 'tipoDocumento', 'numeroDocumento', 'numeroCelular'];
      for (const nombre of campos) {
        expect(error(nombre), nombre).toBe(mensajes.obligatorio(nombre));
      }
    });

    it('CA2: muestra junto a su campo los errores del backend', async () => {
      await llenar();
      enviar();
      await responderError(400, [
        { codigo: 'ERR-GEN-02', campo: 'nombre', mensaje: 'Mensaje de ERR-GEN-02' },
        { codigo: 'ERR-GEN-03', campo: 'numeroCelular', mensaje: 'Mensaje de ERR-GEN-03' },
      ]);

      expect(error('nombre')).toBe('Mensaje de ERR-GEN-02');
      expect(error('numeroCelular')).toBe('Mensaje de ERR-GEN-03');
      expect(aviso()).toBeUndefined();
    });
  });

  describe('P4: errores del dominio junto a su campo', () => {
    it('CA3: ERR-USU-01 va junto al correo, se conservan los datos y se borra la contraseña (AG-04)', async () => {
      await llenar();
      enviar();
      await responderError(422, [{ codigo: 'ERR-USU-01', mensaje: CORREO_REGISTRADO }]);

      expect(error('correoElectronico')).toBe(CORREO_REGISTRADO);
      expect(campo('nombre').value).toBe('Santiago Ramírez');
      expect(campo('correoElectronico').value).toBe('santiago@correo.com');
      expect(campo('numeroDocumento').value).toBe('1036123456');
      expect(campo('contrasena').value).toBe('');
      expect(TestBed.inject(Router).url).toBe('/registro');
    });

    const casos: [string, string, string][] = [
      ['CA4', 'ERR-USU-02', 'numeroDocumento'],
      ['CA9', 'ERR-USU-12', 'contrasena'],
      ['CA10', 'ERR-USU-13', 'numeroDocumento'],
      ['CA12', 'ERR-USU-14', 'tipoDocumento'],
      ['CA14', 'ERR-USU-17', 'numeroCelular'],
    ];
    for (const [criterio, codigo, nombre] of casos) {
      it(`${criterio}: ${codigo} va junto a ${nombre}, tal como llega`, async () => {
        await llenar();
        enviar();
        await responderError(422, [{ codigo, mensaje: `Mensaje de ${codigo}` }]);

        expect(error(nombre)).toBe(`Mensaje de ${codigo}`);
        expect(aviso()).toBeUndefined();
      });
    }

    it('CA13: con TI envía la declaración marcada', async () => {
      await llenar();
      await elegirTipo('Tarjeta de identidad (TI)');
      await (await casillaAcudiente())!.check();
      enviar();

      const peticion = backend.expectOne(URL_USUARIOS);
      expect(peticion.request.body).toMatchObject({ tipoDocumento: 'TI', autorizacionAcudiente: true });
      peticion.flush({ codigo: 'EXI-USU-01', mensaje: CUENTA_CREADA }, { status: 201, statusText: 'Created' });
      await harness.fixture.whenStable();
    });

    it('CA13: el mensaje de ERR-USU-15 va junto a la casilla del acudiente', async () => {
      await llenar();
      await elegirTipo('Tarjeta de identidad (TI)');
      enviar();
      await responderError(422, [{ codigo: 'ERR-USU-15', mensaje: 'Mensaje de ERR-USU-15' }]);

      expect(errorEn('.acudiente')).toBe('Mensaje de ERR-USU-15');
    });

    it('P9: ERR-USU-03 va junto a las opciones de rol', async () => {
      await llenar();
      enviar();
      await responderError(422, [{ codigo: 'ERR-USU-03', mensaje: 'Mensaje de ERR-USU-03' }]);

      expect(errorEn('.rol')).toBe('Mensaje de ERR-USU-03');
    });

    it('P4: un código que no está en la tabla se muestra en el aviso de arriba del botón', async () => {
      await llenar();
      enviar();
      await responderError(422, [{ codigo: 'ERR-USU-99', mensaje: 'Un error que la pantalla no conoce.' }]);

      expect(aviso()).toBe('Un error que la pantalla no conoce.');
    });
  });

  describe('AG-10: falla inesperada', () => {
    it('AG-10: sin conexión muestra ERR-GEN-07', async () => {
      await llenar();
      enviar();
      backend.expectOne(URL_USUARIOS).error(new ProgressEvent('error'), { status: 0 });
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
    });

    it('AG-10: un 500 sin RespuestaError muestra ERR-GEN-07', async () => {
      await llenar();
      enviar();
      backend.expectOne(URL_USUARIOS).flush(null, { status: 500, statusText: 'Error' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
    });
  });
});
