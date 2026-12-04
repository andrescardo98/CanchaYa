import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { MensajesService } from '../../core/mensajes.service';
import { Opcion } from '../../ubicacion/ubicacion.service';
import { MapaUbicacion, Punto } from '../mapa-ubicacion/mapa-ubicacion';
import { RegistroEscenario } from './registro-escenario';

const URL_DEPARTAMENTOS = `${environment.apiUrl}/departamentos`;
const URL_ESCENARIOS = `${environment.apiUrl}/escenarios`;
const ANTIOQUIA: Opcion = { id: 'd-ant', nombre: 'Antioquia' };
const CALDAS: Opcion = { id: 'd-cal', nombre: 'Caldas' };
const CIUDADES_ANTIOQUIA: Opcion[] = [
  { id: 'c-mar', nombre: 'Marinilla' },
  { id: 'c-rio', nombre: 'Rionegro' },
];
const CIUDADES_CALDAS: Opcion[] = [{ id: 'c-man', nombre: 'Manizales' }];
const REGISTRADO =
  'El escenario se registró correctamente. Será visible para los jugadores cuando el administrador del sistema lo active.';

/** Reemplaza al mapa de Leaflet, que ya tiene su prueba: aquí solo importa lo que entrega y recibe. */
@Component({ selector: 'app-mapa-ubicacion', template: '' })
class MapaFalso {
  readonly punto = input<Punto | null>(null);
  readonly marcar = output<Punto>();
}

// El backend (EscenarioController y UbicacionController) lo reemplaza HttpTestingController; las rutas
// son las reales de app.routes.ts. Los selectores de Material se manejan con su harness de prueba.
describe('RegistroEscenario', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let material: HarnessLoader;
  let pagina: HTMLElement;

  // jsdom no implementa las direcciones locales de los archivos (blob:) que usan las miniaturas
  const crear = vi.fn((archivo: File) => `blob:${archivo.name}`);
  const revocar = vi.fn();

  beforeEach(() => {
    crear.mockClear();
    revocar.mockClear();
    // Una subclase para no tocar el URL real; vi.unstubAllGlobals() lo devuelve al terminar
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL = crear;
        static override revokeObjectURL = revocar;
      },
    );
    // La ruta exige sesión (sesionGuard): basta con que haya un token guardado
    localStorage.setItem('canchaya.token', 'token');
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    TestBed.overrideComponent(RegistroEscenario, {
      remove: { imports: [MapaUbicacion] },
      add: { imports: [MapaFalso] },
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  /** Abre la pantalla y responde la lista de departamentos. */
  async function abrir(departamentos: Opcion[] = [ANTIOQUIA], url = '/mis-escenarios/nuevo') {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.detectChanges();
    backend.expectOne(URL_DEPARTAMENTOS).flush(departamentos);
    await harness.fixture.whenStable();
    harness.detectChanges();
    pagina = harness.routeNativeElement!;
    material = TestbedHarnessEnvironment.loader(harness.fixture);
  }

  async function responderCiudades(departamento: Opcion, ciudades: Opcion[]) {
    backend.expectOne(`${URL_DEPARTAMENTOS}/${departamento.id}/ciudades`).flush(ciudades);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  /** Con un solo departamento, la pantalla pide sus ciudades al abrir (P7). */
  async function abrirConAntioquia() {
    await abrir();
    await responderCiudades(ANTIOQUIA, CIUDADES_ANTIOQUIA);
  }

  function campo(nombre: string): HTMLInputElement | HTMLTextAreaElement {
    return pagina.querySelector(`[formcontrolname="${nombre}"]`)!;
  }

  function caja(nombre: string): HTMLElement {
    return campo(nombre).closest('mat-form-field')!;
  }

  function error(nombre: string): string | undefined {
    return caja(nombre).querySelector('mat-error')?.textContent?.trim();
  }

  function errorUbicacion(): string | undefined {
    return pagina.querySelector('.ubicacion mat-error')?.textContent?.trim();
  }

  /** Escribe y sale del campo (AG-02). */
  function escribir(nombre: string, valor: string) {
    const elemento = campo(nombre);
    elemento.value = valor;
    elemento.dispatchEvent(new Event('input'));
    elemento.dispatchEvent(new Event('blur'));
    harness.detectChanges();
  }

  function selector(nombre: string) {
    return material.getHarness(
      MatSelectHarness.with({ selector: `[formcontrolname="${nombre}"]` }),
    );
  }

  async function elegir(nombre: string, texto: string) {
    const lista = await selector(nombre);
    await lista.open();
    await lista.clickOptions({ text: texto });
    harness.detectChanges();
  }

  function mapa(): MapaFalso {
    return harness.fixture.debugElement.query(By.directive(MapaFalso))
      .componentInstance as MapaFalso;
  }

  async function marcarEnElMapa(punto: Punto) {
    mapa().marcar.emit(punto);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function enviar() {
    pagina.querySelector('form')!.dispatchEvent(new Event('submit'));
    harness.detectChanges();
  }

  function foto(nombre: string): File {
    return new File([new Uint8Array([0xff, 0xd8, 0xff])], nombre, { type: 'image/jpeg' });
  }

  function selectorFotos(): HTMLInputElement {
    return pagina.querySelector('input[type="file"]')!;
  }

  /** Elige archivos en el selector del navegador. jsdom no deja asignar `files`, así que se define. */
  function agregarFotos(...archivos: File[]) {
    const input = selectorFotos();
    Object.defineProperty(input, 'files', { value: archivos, configurable: true });
    input.dispatchEvent(new Event('change'));
    harness.detectChanges();
  }

  function miniaturas(): HTMLImageElement[] {
    return Array.from(pagina.querySelectorAll<HTMLImageElement>('.miniatura img'));
  }

  function texto(selector: string): string | undefined {
    return pagina.querySelector(selector)?.textContent?.trim();
  }

  /** Deja el formulario completo y válido, con dos fotos. */
  async function llenar() {
    escribir('nombre', '  Sintéticas San Antonio ');
    escribir('descripcion', 'Dos canchas de fútbol 5.');
    await elegir('ciudadId', 'Rionegro');
    escribir('direccion', 'Calle 10 # 20-30');
    escribir('telefonoContacto', '+573001234567');
    escribir('correoContacto', 'contacto@sinteticas.com');
    await marcarEnElMapa({ latitud: 6.153421, longitud: -75.374512 });
    agregarFotos(foto('cancha.jpg'), foto('fachada.png'));
  }

  /** Responde POST /api/escenarios con un error, en el formato RespuestaError. */
  async function responderError(
    status: number,
    errores: { codigo: string; campo?: string; mensaje: string }[],
  ) {
    backend.expectOne(URL_ESCENARIOS).flush({ errores }, { status, statusText: 'Error' });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('P1: /mis-escenarios lleva al registro de escenario', async () => {
    await abrir([ANTIOQUIA], '/mis-escenarios');
    await responderCiudades(ANTIOQUIA, CIUDADES_ANTIOQUIA);

    expect(TestBed.inject(Router).url).toBe('/mis-escenarios/nuevo');
    expect(pagina.querySelector('h1')?.textContent).toContain('Registrar escenario');
  });

  describe('CA6: departamento y ciudad', () => {
    it('P7: con un solo departamento, queda elegido y se cargan sus ciudades', async () => {
      await abrirConAntioquia();

      expect(await (await selector('departamentoId')).getValueText()).toBe('Antioquia');
      const ciudad = await selector('ciudadId');
      expect(await ciudad.isDisabled()).toBe(false);
      await ciudad.open();
      expect(await Promise.all((await ciudad.getOptions()).map((o) => o.getText()))).toEqual([
        'Marinilla',
        'Rionegro',
      ]);
    });

    it('con varios departamentos, la ciudad espera a que se elija uno y solo trae las de ese departamento', async () => {
      await abrir([ANTIOQUIA, CALDAS]);
      backend.expectNone(`${URL_DEPARTAMENTOS}/${ANTIOQUIA.id}/ciudades`);
      expect(await (await selector('ciudadId')).isDisabled()).toBe(true);

      await elegir('departamentoId', 'Caldas');
      await responderCiudades(CALDAS, CIUDADES_CALDAS);
      const ciudad = await selector('ciudadId');
      await ciudad.open();
      expect(await Promise.all((await ciudad.getOptions()).map((o) => o.getText()))).toEqual([
        'Manizales',
      ]);
    });

    it('al cambiar de departamento se borra la ciudad elegida', async () => {
      await abrir([ANTIOQUIA, CALDAS]);
      await elegir('departamentoId', 'Antioquia');
      await responderCiudades(ANTIOQUIA, CIUDADES_ANTIOQUIA);
      await elegir('ciudadId', 'Rionegro');

      await elegir('departamentoId', 'Caldas');
      await responderCiudades(CALDAS, CIUDADES_CALDAS);

      // Sin valor, el selector vuelve a mostrar su texto de muestra
      expect(await (await selector('ciudadId')).getValueText()).toBe('Seleccione…');
    });

    it('AG-10: si no se pueden cargar las listas, muestra ERR-GEN-07', async () => {
      harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/mis-escenarios/nuevo');
      harness.detectChanges();
      backend.expectOne(URL_DEPARTAMENTOS).flush(null, { status: 500, statusText: 'Error' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(harness.routeNativeElement!.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
        mensajes.texto('ERR-GEN-07'),
      );
    });
  });

  it('CA7: un campo correcto no muestra mensaje al salir de él', async () => {
    await abrirConAntioquia();

    escribir('nombre', 'Sintéticas San Antonio');
    escribir('descripcion', 'Dos canchas de fútbol 5 con iluminación.');
    escribir('direccion', 'Calle 10 # 20-30, barrio San Antonio');
    escribir('telefonoContacto', '+573001234567');
    escribir('correoContacto', 'contacto@sinteticas.com');
    await elegir('ciudadId', 'Rionegro');
    await marcarEnElMapa({ latitud: 6.153421, longitud: -75.374512 });

    expect(pagina.querySelectorAll('mat-error').length).toBe(0);
  });

  describe('CA8: al salir de un campo con error se muestra su mensaje', () => {
    beforeEach(abrirConAntioquia);

    it('ERR-GEN-01: obligatorios, también con solo espacios (AG-06)', () => {
      escribir('nombre', '   ');
      escribir('direccion', '');
      escribir('telefonoContacto', '');

      expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));
      expect(error('direccion')).toBe(mensajes.obligatorio('direccion'));
      expect(error('telefonoContacto')).toBe(mensajes.obligatorio('telefonoContacto'));
    });

    it('ERR-GEN-03: longitudes del requisito de información', () => {
      escribir('nombre', 'a'.repeat(101));
      escribir('descripcion', 'a'.repeat(501));
      escribir('direccion', 'a'.repeat(201));
      escribir('telefonoContacto', '1'.repeat(16));
      escribir('correoContacto', `${'a'.repeat(140)}@correo.com`);

      expect(error('nombre')).toBe(mensajes.longitud('nombre', 1, 100));
      expect(error('descripcion')).toBe(mensajes.longitud('descripcion', 0, 500));
      expect(error('direccion')).toBe(mensajes.longitud('direccion', 1, 200));
      expect(error('telefonoContacto')).toBe(mensajes.longitud('telefonoContacto', 0, 15));
      expect(error('correoContacto')).toBe(mensajes.longitud('correoContacto', 5, 150));
    });

    it('ERR-GEN-02: formato del teléfono (P3) y del correo de contacto', () => {
      escribir('telefonoContacto', '300 123 4567');
      escribir('correoContacto', 'contacto.sinteticas.com');

      expect(error('telefonoContacto')).toBe(mensajes.formatoInvalido('telefonoContacto'));
      expect(error('correoContacto')).toBe(mensajes.formatoInvalido('correoContacto'));
    });

    it('la descripción y el correo de contacto son opcionales', () => {
      escribir('descripcion', '');
      escribir('correoContacto', '  ');

      expect(error('descripcion')).toBeUndefined();
      expect(error('correoContacto')).toBeUndefined();
    });
  });

  describe('CA2: al registrar con datos incorrectos', () => {
    beforeEach(abrirConAntioquia);

    it('muestra todos los errores, también el de la ubicación, y no envía nada (AG-03)', () => {
      enviar();

      expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));
      expect(error('ciudadId')).toBe(mensajes.obligatorio('ciudadId'));
      expect(error('direccion')).toBe(mensajes.obligatorio('direccion'));
      expect(error('telefonoContacto')).toBe(mensajes.obligatorio('telefonoContacto'));
      expect(errorUbicacion()).toBe(mensajes.obligatorio('ubicacion'));
      backend.expectNone(URL_ESCENARIOS);
    });

    it('al marcar el punto se quita el error de la ubicación y el mapa recibe el punto', async () => {
      enviar();
      await marcarEnElMapa({ latitud: 6.153421, longitud: -75.374512 });

      expect(errorUbicacion()).toBeUndefined();
      expect(mapa().punto()).toEqual({ latitud: 6.153421, longitud: -75.374512 });
    });
  });

  it('CA2: sin departamento elegido, pide el departamento', async () => {
    await abrir([ANTIOQUIA, CALDAS]);
    enviar();

    expect(error('departamentoId')).toBe(mensajes.obligatorio('departamentoId'));
    backend.expectNone(URL_ESCENARIOS);
  });

  describe('fotos (P4)', () => {
    beforeEach(abrirConAntioquia);

    it('CA9 a CA11: muestra la regla de las fotos del catálogo y no limita los archivos a JPG o PNG', () => {
      expect(pagina.querySelector('.fotos .ayuda')?.textContent?.trim()).toBe(
        mensajes.formatoEsperado('fotos'),
      );
      // Solo imágenes: los formatos admitidos (PAR-ESC-03) los decide el backend
      expect(selectorFotos().accept).toBe('image/*');
      expect(selectorFotos().multiple).toBe(true);
    });

    it('agregar fotos muestra una miniatura de cada una, también si se agregan en dos veces', () => {
      agregarFotos(foto('cancha.jpg'), foto('fachada.png'));
      agregarFotos(foto('camerinos.jpg'));

      expect(miniaturas().map((img) => img.getAttribute('src'))).toEqual([
        'blob:cancha.jpg',
        'blob:fachada.png',
        'blob:camerinos.jpg',
      ]);
      expect(miniaturas().map((img) => img.alt)).toEqual([
        'cancha.jpg',
        'fachada.png',
        'camerinos.jpg',
      ]);
      // Se vacía el selector para poder volver a elegir el mismo archivo después de quitarlo
      expect(selectorFotos().value).toBe('');
    });

    it('CA9: no limita la cantidad: más de 5 fotos también se muestran (lo decide el backend)', () => {
      agregarFotos(...['1', '2', '3', '4', '5', '6'].map((n) => foto(`${n}.jpg`)));

      expect(miniaturas().length).toBe(6);
    });

    it('«Quitar» saca la foto y libera su dirección local', () => {
      agregarFotos(foto('cancha.jpg'), foto('fachada.png'));

      const quitar = pagina.querySelector<HTMLButtonElement>(
        'button[aria-label="Quitar la foto fachada.png"]',
      )!;
      quitar.click();
      harness.detectChanges();

      expect(miniaturas().map((img) => img.alt)).toEqual(['cancha.jpg']);
      expect(revocar).toHaveBeenCalledWith('blob:fachada.png');
    });

    it('al salir de la pantalla libera las direcciones locales de las fotos', () => {
      agregarFotos(foto('cancha.jpg'));
      harness.fixture.destroy();

      expect(revocar).toHaveBeenCalledWith('blob:cancha.jpg');
    });
  });

  describe('al registrar (T6)', () => {
    beforeEach(abrirConAntioquia);

    it('CA1: envía los datos y las fotos y, con éxito, limpia el formulario y muestra EXI-ESC-01 (P6, AG-04)', async () => {
      await llenar();
      enviar();

      const peticion = backend.expectOne(URL_ESCENARIOS);
      const cuerpo = peticion.request.body as FormData;
      expect(JSON.parse(await (cuerpo.get('datos') as Blob).text())).toEqual({
        nombre: 'Sintéticas San Antonio',
        descripcion: 'Dos canchas de fútbol 5.',
        direccion: 'Calle 10 # 20-30',
        ciudadId: 'c-rio',
        latitud: 6.153421,
        longitud: -75.374512,
        telefonoContacto: '+573001234567',
        correoContacto: 'contacto@sinteticas.com',
      });
      expect((cuerpo.getAll('fotos') as File[]).map((archivo) => archivo.name)).toEqual([
        'cancha.jpg',
        'fachada.png',
      ]);
      // Mientras espera, el botón no deja registrar dos veces
      expect(pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);

      peticion.flush(
        { codigo: 'EXI-ESC-01', mensaje: REGISTRADO, id: 'e1' },
        { status: 201, statusText: 'Created' },
      );
      await harness.fixture.whenStable();
      harness.detectChanges();
      // P7: el departamento único vuelve a quedar elegido y sus ciudades se piden otra vez
      await responderCiudades(ANTIOQUIA, CIUDADES_ANTIOQUIA);

      expect(texto('.exito')).toBe(REGISTRADO);
      expect(campo('nombre').value).toBe('');
      expect(campo('telefonoContacto').value).toBe('');
      expect(await (await selector('departamentoId')).getValueText()).toBe('Antioquia');
      expect(await (await selector('ciudadId')).getValueText()).toBe('Seleccione…');
      expect(mapa().punto()).toBeNull();
      expect(miniaturas().length).toBe(0);
      expect(revocar).toHaveBeenCalledWith('blob:cancha.jpg');
      // Limpio y sin tocar: no aparece ningún error de obligatorio
      expect(pagina.querySelectorAll('mat-error').length).toBe(0);
      expect(pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
        false,
      );
    });

    it('CA2: un 400 pone cada mensaje junto a su campo, y latitud y longitud debajo del mapa', async () => {
      await llenar();
      enviar();
      await responderError(400, [
        {
          codigo: 'ERR-GEN-03',
          campo: 'nombre',
          mensaje: 'El campo nombre debe tener entre 1 y 100 caracteres.',
        },
        { codigo: 'ERR-GEN-01', campo: 'latitud', mensaje: 'El campo latitud es obligatorio.' },
      ]);

      expect(error('nombre')).toBe('El campo nombre debe tener entre 1 y 100 caracteres.');
      expect(errorUbicacion()).toBe('El campo latitud es obligatorio.');
      expect(texto('.exito')).toBeUndefined();
    });

    it('CA3: ERR-ESC-01 se muestra en el aviso y se conservan los datos, el punto y las fotos (AG-04)', async () => {
      await llenar();
      enviar();
      await responderError(403, [
        {
          codigo: 'ERR-ESC-01',
          mensaje: 'Solo un administrador de cancha puede registrar escenarios.',
        },
      ]);

      expect(texto('.aviso')).toBe('Solo un administrador de cancha puede registrar escenarios.');
      expect(campo('nombre').value).toBe('  Sintéticas San Antonio ');
      expect(mapa().punto()).toEqual({ latitud: 6.153421, longitud: -75.374512 });
      expect(miniaturas().length).toBe(2);
      expect(pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
        false,
      );
    });

    it('CA4: ERR-ESC-02 va junto a la ciudad', async () => {
      await llenar();
      enviar();
      await responderError(422, [
        {
          codigo: 'ERR-ESC-02',
          mensaje: 'La ciudad seleccionada no existe. Elija una ciudad de la lista.',
        },
      ]);

      expect(error('ciudadId')).toBe(
        'La ciudad seleccionada no existe. Elija una ciudad de la lista.',
      );
      expect(texto('.aviso')).toBeUndefined();
    });

    it('CA5: ERR-ESC-03 va debajo del mapa y se quita al marcar otro punto', async () => {
      await llenar();
      enviar();
      await responderError(422, [
        {
          codigo: 'ERR-ESC-03',
          mensaje: 'La ubicación del escenario no es válida. Marque de nuevo el punto en el mapa.',
        },
      ]);

      expect(errorUbicacion()).toBe(
        'La ubicación del escenario no es válida. Marque de nuevo el punto en el mapa.',
      );
      await marcarEnElMapa({ latitud: 6.17, longitud: -75.33 });
      expect(errorUbicacion()).toBeUndefined();
    });

    it('CA9, CA10, CA11: ERR-ESC-13 va en la sección de fotos tal como llega y se quita al cambiar las fotos', async () => {
      const mensaje =
        'Las fotos no cumplen las condiciones: la foto fachada.png pesa más de 2 MB. Se permiten máximo 5 fotos por escenario, en formato JPG o PNG y de hasta 2 MB cada una.';
      await llenar();
      enviar();
      await responderError(422, [{ codigo: 'ERR-ESC-13', mensaje }]);

      expect(texto('.fotos mat-error')).toBe(mensaje);
      expect(texto('.aviso')).toBeUndefined();

      pagina
        .querySelector<HTMLButtonElement>('button[aria-label="Quitar la foto fachada.png"]')!
        .click();
      harness.detectChanges();
      expect(texto('.fotos mat-error')).toBeUndefined();
    });

    it('AG-10: sin respuesta del backend (status 0 o 500) muestra ERR-GEN-07', async () => {
      await llenar();
      enviar();
      backend.expectOne(URL_ESCENARIOS).error(new ProgressEvent('error'));
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(texto('.aviso')).toBe(mensajes.texto('ERR-GEN-07'));
    });

    it('un nuevo intento borra el aviso anterior', async () => {
      await llenar();
      enviar();
      await responderError(403, [
        {
          codigo: 'ERR-ESC-01',
          mensaje: 'Solo un administrador de cancha puede registrar escenarios.',
        },
      ]);
      enviar();

      expect(texto('.aviso')).toBeUndefined();
      backend
        .expectOne(URL_ESCENARIOS)
        .flush(
          { codigo: 'EXI-ESC-01', mensaje: REGISTRADO, id: 'e1' },
          { status: 201, statusText: 'Created' },
        );
      await harness.fixture.whenStable();
      await responderCiudades(ANTIOQUIA, CIUDADES_ANTIOQUIA);
    });
  });
});
