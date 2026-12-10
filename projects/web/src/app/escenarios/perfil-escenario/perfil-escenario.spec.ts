import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeEsCo from '@angular/common/locales/es-CO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { MensajesService } from '../../core/mensajes.service';
import { MapaUbicacion } from '../mapa-ubicacion/mapa-ubicacion';
import { PerfilEscenario as DatosPerfil } from '../escenarios.service';
import { PerfilEscenario } from './perfil-escenario';

const ESCENARIO_ID = '6f1c2a34-0000-4000-8000-000000000002';
const URL_PERFIL = `${environment.apiUrl}/escenarios/${ESCENARIO_ID}/perfil`;
// CurrencyPipe con es-CO separa el símbolo del número con un espacio fijo
const ESPACIO_FIJO = String.fromCharCode(0xa0);

const PERFIL: DatosPerfil = {
  id: ESCENARIO_ID,
  nombre: 'Sintéticas San Antonio',
  descripcion: 'Tres canchas sintéticas con iluminación nocturna.',
  direccion: 'Calle 49 # 52-30',
  ciudad: 'Rionegro',
  departamento: 'Antioquia',
  latitud: 6.155123,
  longitud: -75.374456,
  telefonoContacto: '+576045312200',
  correoContacto: 'reservas@sanantonio.co',
  fotos: ['https://fotos.ejemplo/1.jpg', 'https://fotos.ejemplo/2.jpg', 'https://fotos.ejemplo/3.jpg'],
  canchas: [{ id: 'c1', nombre: 'Cancha 1', tipoCancha: 'Fútbol 5', precioHora: 80000 }],
  calificacionPromedio: 4.3,
  codigo: null,
  mensaje: null,
};

// El backend (EscenarioController.perfil) lo reemplaza HttpTestingController. La ruta se declara aquí;
// que no exija sesión (CA6) lo revisa app.routes.spec.ts.
describe('PerfilEscenario', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let pagina: HTMLElement;

  beforeEach(async () => {
    registerLocaleData(localeEsCo);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'escenarios/:escenarioId', component: PerfilEscenario },
          { path: 'canchas', children: [] },
          { path: 'canchas/:canchaId/disponibilidad', children: [] },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'es-CO' },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/escenarios/${ESCENARIO_ID}`);
    pagina = harness.routeNativeElement!;
  });

  afterEach(() => backend.verify());

  async function cargar(perfil: DatosPerfil = PERFIL) {
    const peticion = backend.expectOne(URL_PERFIL);
    expect(peticion.request.method).toBe('GET');
    peticion.flush(perfil);
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function texto(selector: string): string {
    return pagina.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  function fotoGrande(): HTMLImageElement {
    return pagina.querySelector<HTMLImageElement>('.galeria__principal')!;
  }

  function miniaturas(): HTMLButtonElement[] {
    return Array.from(pagina.querySelectorAll<HTMLButtonElement>('.galeria__miniatura'));
  }

  function sinFicha() {
    expect(pagina.querySelector('h1')).toBeNull();
    expect(pagina.querySelector('.galeria')).toBeNull();
    expect(pagina.querySelector('.contacto')).toBeNull();
    expect(pagina.querySelector('app-mapa-ubicacion')).toBeNull();
  }

  it('CA1: muestra la ficha completa del escenario', async () => {
    await cargar();

    expect(texto('h1')).toBe('Sintéticas San Antonio');
    // Un decimal, con la coma de es-CO
    expect(texto('.calificacion')).toBe('4,3');
    expect(texto('.ubicacion')).toBe('Calle 49 # 52-30, Rionegro');
    expect(texto('.descripcion')).toContain('Tres canchas sintéticas con iluminación nocturna.');

    expect(texto('.contacto__telefono')).toBe('+576045312200');
    expect(texto('.contacto__correo')).toBe('reservas@sanantonio.co');
    expect(texto('.contacto__direccion')).toBe('Calle 49 # 52-30, Rionegro, Antioquia');

    // La primera foto es la grande; debajo, una miniatura por foto
    expect(fotoGrande().getAttribute('src')).toBe('https://fotos.ejemplo/1.jpg');
    expect(fotoGrande().alt).toBe('Sintéticas San Antonio');
    expect(miniaturas()).toHaveLength(3);
    expect(miniaturas()[0].getAttribute('aria-pressed')).toBe('true');

    // P11: el mapa de solo lectura con el punto del escenario
    const mapa = harness.fixture.debugElement.query((d) => d.componentInstance instanceof MapaUbicacion)
      ?.componentInstance as MapaUbicacion;
    expect(mapa.soloLectura()).toBe(true);
    expect(mapa.punto()).toEqual({ latitud: 6.155123, longitud: -75.374456 });

    expect(pagina.querySelector('.aviso')).toBeNull();
    expect(pagina.querySelector<HTMLAnchorElement>('a.volver')?.getAttribute('href')).toBe('/canchas');
  });

  it('CA1: sin descripción ni correo no muestra esas partes', async () => {
    await cargar({ ...PERFIL, descripcion: null, correoContacto: null });

    expect(pagina.querySelector('.descripcion')).toBeNull();
    expect(pagina.querySelector('.contacto__correo')).toBeNull();
    expect(texto('.contacto__telefono')).toBe('+576045312200');
  });

  it('CA1: la miniatura elegida pasa a ser la foto grande', async () => {
    await cargar();

    miniaturas()[2].click();
    harness.detectChanges();

    expect(fotoGrande().getAttribute('src')).toBe('https://fotos.ejemplo/3.jpg');
    expect(miniaturas()[2].getAttribute('aria-pressed')).toBe('true');
    expect(miniaturas()[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('CA1: con una sola foto no hay miniaturas', async () => {
    await cargar({ ...PERFIL, fotos: ['https://fotos.ejemplo/1.jpg'] });

    expect(fotoGrande().getAttribute('src')).toBe('https://fotos.ejemplo/1.jpg');
    expect(miniaturas()).toHaveLength(0);
  });

  it('CA2: sin reseñas muestra INF-RSE-01 y ninguna calificación', async () => {
    await cargar({
      ...PERFIL,
      calificacionPromedio: null,
      codigo: 'INF-RSE-01',
      mensaje: mensajes.texto('INF-RSE-01'),
    });

    expect(pagina.querySelector('.calificacion')).toBeNull();
    expect(texto('.sin-resenas')).toBe(mensajes.texto('INF-RSE-01'));
  });

  it('CA3: sin fotos muestra la imagen por defecto', async () => {
    await cargar({ ...PERFIL, fotos: [] });

    expect(fotoGrande().getAttribute('src')).toBe('/escenario-por-defecto.svg');
    expect(fotoGrande().alt).toBe('Sintéticas San Antonio');
    expect(miniaturas()).toHaveLength(0);
  });

  it('CA4: si el escenario no existe o está inactivo muestra ERR-ESC-06 sin la ficha', async () => {
    backend.expectOne(URL_PERFIL).flush(
      { errores: [{ codigo: 'ERR-ESC-06', mensaje: mensajes.texto('ERR-ESC-06') }] },
      { status: 404, statusText: 'Not Found' },
    );
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(texto('.aviso')).toBe(mensajes.texto('ERR-ESC-06'));
    sinFicha();
    // Puede volver a la búsqueda
    expect(pagina.querySelector('a.volver')).not.toBeNull();
  });

  it('AG-10: sin RespuestaError (sin conexión o falla inesperada) muestra ERR-GEN-07', async () => {
    backend.expectOne(URL_PERFIL).error(new ProgressEvent('error'));
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(texto('.aviso')).toBe(mensajes.texto('ERR-GEN-07'));
    sinFicha();
  });

  describe('canchas', () => {
    const CANCHAS: DatosPerfil['canchas'] = [
      { id: 'c1', nombre: 'Cancha 1', tipoCancha: 'Fútbol 5', precioHora: 80000 },
      { id: 'c3', nombre: 'Cancha 3', tipoCancha: 'Fútbol 7', precioHora: 120000 },
    ];

    function tarjetas(): HTMLElement[] {
      return Array.from(pagina.querySelectorAll<HTMLElement>('.cancha'));
    }

    function textoDe(elemento: Element, selector: string): string {
      return elemento.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    }

    it('CA1: muestra las canchas con su tipo y su precio por hora', async () => {
      await cargar({ ...PERFIL, canchas: CANCHAS });

      // En el orden en que llegan: el backend ya las ordena por nombre
      expect(tarjetas().map((t) => textoDe(t, '.cancha__nombre'))).toEqual(['Cancha 1', 'Cancha 3']);
      expect(tarjetas().map((t) => textoDe(t, '.cancha__tipo'))).toEqual(['Fútbol 5', 'Fútbol 7']);
      // CurrencyPipe con es-CO, como en HU6
      expect(tarjetas().map((t) => textoDe(t, '.cancha__precio strong').replaceAll(ESPACIO_FIJO, ' '))).toEqual([
        '$ 80.000',
        '$ 120.000',
      ]);
      expect(tarjetas().map((t) => textoDe(t, '.cancha__unidad'))).toEqual(['/ hora', '/ hora']);
    });

    it('CA5: Ver disponibilidad lleva a la disponibilidad de esa cancha', async () => {
      await cargar({ ...PERFIL, canchas: CANCHAS });

      const enlace = tarjetas()[1].querySelector<HTMLAnchorElement>('a.cancha__disponibilidad')!;
      expect(enlace.textContent?.trim()).toBe('Ver disponibilidad');
      expect(enlace.getAttribute('href')).toBe('/canchas/c3/disponibilidad');

      enlace.click();
      await harness.fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/canchas/c3/disponibilidad');
    });

    it('P9: sin canchas para mostrar, la sección no aparece', async () => {
      await cargar({ ...PERFIL, canchas: [] });

      expect(pagina.querySelector('.canchas')).toBeNull();
      // El resto de la ficha sí se muestra
      expect(texto('h1')).toBe('Sintéticas San Antonio');
    });
  });

  it('mientras llega la respuesta no muestra la ficha ni un error', () => {
    harness.detectChanges();

    expect(pagina.querySelector('.aviso')).toBeNull();
    sinFicha();
    backend.expectOne(URL_PERFIL).flush(PERFIL);
  });
});
