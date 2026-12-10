import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import localeEsCo from '@angular/common/locales/es-CO';
import { LOCALE_ID } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonToggleHarness } from '@angular/material/button-toggle/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSliderHarness } from '@angular/material/slider/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { CanchaEncontrada, RespuestaBusquedaCanchas } from '../busqueda-canchas.service';
import { MapaBusqueda } from '../mapa-busqueda/mapa-busqueda';
import { Punto } from '../mapa-ubicacion/mapa-ubicacion';
import { UbicacionJugadorService } from '../ubicacion-jugador.service';

const URL_BUSQUEDA = `${environment.apiUrl}/canchas/busqueda`;
const URL_DEPARTAMENTOS = `${environment.apiUrl}/departamentos`;
const URL_TIPOS = `${environment.apiUrl}/tipos-cancha`;
const DEPARTAMENTOS = [
  { id: 'd1', nombre: 'Antioquia' },
  { id: 'd2', nombre: 'Caldas' },
];
const TIPOS = [
  { id: 't5', codigo: 'F5', nombre: 'Fútbol 5', capacidadJugadores: 10 },
  { id: 't7', codigo: 'F7', nombre: 'Fútbol 7', capacidadJugadores: 14 },
];
const JUGADOR: Punto = { latitud: 6.15, longitud: -75.37 };

const CANCHA_1: CanchaEncontrada = {
  escenarioId: 'e1',
  nombreEscenario: 'Sintéticas San Antonio',
  latitud: 6.155,
  longitud: -75.374,
  canchaId: 'c1',
  nombreCancha: 'Cancha 1',
  tipoCancha: 'Fútbol 5',
  precioHora: 80000,
  distanciaKm: 1.2,
  calificacionPromedio: null,
};
// Llega segunda aunque su nombre va primero: el orden es el del backend (CA1)
const CANCHA_A: CanchaEncontrada = {
  ...CANCHA_1,
  escenarioId: 'e2',
  nombreEscenario: 'Complejo Llanogrande',
  canchaId: 'c2',
  nombreCancha: 'Cancha A',
  precioHora: 90000,
  distanciaKm: 4.6,
};

function respuesta(cambios: Partial<RespuestaBusquedaCanchas> = {}): RespuestaBusquedaCanchas {
  return {
    resultados: [CANCHA_1, CANCHA_A],
    radioKm: 5,
    radioMinimoKm: 1,
    radioMaximoKm: 30,
    fechaMinima: '2026-12-09',
    fechaMaxima: '2027-01-08',
    codigo: null,
    mensaje: null,
    ...cambios,
  };
}

// El backend (BusquedaCanchasController) lo reemplaza HttpTestingController y la ubicación del
// navegador, un doble de UbicacionJugadorService. Las rutas son las reales de app.routes.ts.
describe('BusquedaCanchas', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let pagina: HTMLElement;
  let ubicacion: () => Observable<Punto | null>;
  let material: HarnessLoader;
  /** El ancho de la pantalla que responde el doble de BreakpointObserver: celular por defecto. */
  let computador: boolean;

  beforeEach(() => {
    // Números y precios como en app.config.ts: «1,2» y «$ 80.000»
    registerLocaleData(localeEsCo);
    ubicacion = () => of(JUGADOR);
    computador = false;
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'es-CO' },
        { provide: UbicacionJugadorService, useValue: { ubicacion: () => ubicacion() } },
        {
          provide: BreakpointObserver,
          useValue: {
            observe: () => of({ matches: computador, breakpoints: {} }),
            isMatched: () => computador,
          },
        },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);
  });

  afterEach(() => backend.verify());

  /**
   * Abre /canchas sin sesión (CA9) y responde los departamentos y los tipos de cancha de los
   * filtros; la búsqueda automática queda esperando respuesta.
   */
  async function abrir(): Promise<TestRequest> {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/canchas');
    harness.detectChanges();
    pagina = harness.routeNativeElement!;
    material = TestbedHarnessEnvironment.loader(harness.fixture);
    backend.expectOne(URL_DEPARTAMENTOS).flush(DEPARTAMENTOS);
    backend.expectOne(URL_TIPOS).flush(TIPOS);
    return pedidoBusqueda();
  }

  function pedidoBusqueda(): TestRequest {
    return backend.expectOne((r) => r.method === 'GET' && r.url === URL_BUSQUEDA);
  }

  /** Abre la pantalla y responde la primera búsqueda, para tener los límites del radio y de la fecha. */
  async function abrirConResultados(cambios: Partial<RespuestaBusquedaCanchas> = {}) {
    await responder(await abrir(), respuesta(cambios));
  }

  function lista(control: string) {
    return material.getHarness(
      MatSelectHarness.with({ selector: `[formcontrolname="${control}"]` }),
    );
  }

  async function elegir(control: string, opcion: string | RegExp) {
    const select = await lista(control);
    await select.open();
    await select.clickOptions({ text: opcion });
    await harness.fixture.whenStable();
  }

  /** Pulsa «Buscar» y devuelve la petición que salió. */
  async function pulsarBuscar(): Promise<TestRequest> {
    pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await harness.fixture.whenStable();
    return pedidoBusqueda();
  }

  async function responder(
    peticion: TestRequest,
    cuerpo: RespuestaBusquedaCanchas | RespuestaError | null,
    estado = 200,
  ) {
    peticion.flush(cuerpo, { status: estado, statusText: estado === 200 ? 'OK' : 'Error' });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function tarjetas(): HTMLElement[] {
    return Array.from(pagina.querySelectorAll<HTMLElement>('.resultado'));
  }

  const texto = (elemento: Element | null) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  it('CA1 y CA10: con ubicación busca sin radio y muestra las canchas en el orden del backend con su distancia', async () => {
    const peticion = await abrir();
    expect(peticion.request.params.get('latitud')).toBe('6.15');
    expect(peticion.request.params.get('longitud')).toBe('-75.37');
    expect(peticion.request.params.has('radioKm')).toBe(false);

    await responder(peticion, respuesta());

    expect(texto(pagina.querySelector('.conteo'))).toBe('2 canchas encontradas a 5 km o menos');
    const [primera, segunda] = tarjetas();
    expect(texto(primera.querySelector('h2'))).toBe('Sintéticas San Antonio');
    expect(texto(primera)).toContain('Cancha 1 · Fútbol 5');
    expect(texto(primera)).toContain('a 1,2 km');
    expect(texto(primera)).toMatch(/\$\s?80\.000\s?\/ hora/);
    expect(texto(segunda.querySelector('h2'))).toBe('Complejo Llanogrande');
    expect(texto(segunda)).toContain('a 4,6 km');
    // Sin código informativo no hay aviso
    expect(pagina.querySelector('.informacion')).toBeNull();
  });

  it('CA2: sin permiso de ubicación busca sin coordenadas y muestra INF-ESC-03 tal como llega, sin distancia', async () => {
    ubicacion = () => of(null);
    const peticion = await abrir();
    expect(peticion.request.params.keys()).toEqual([]);

    await responder(
      peticion,
      respuesta({
        resultados: [{ ...CANCHA_1, distanciaKm: null }],
        radioKm: null,
        codigo: 'INF-ESC-03',
        mensaje: 'Mensaje INF-ESC-03 del backend',
      }),
    );

    expect(texto(pagina.querySelector('.informacion'))).toBe('Mensaje INF-ESC-03 del backend');
    expect(texto(pagina.querySelector('.conteo'))).toBe('1 cancha encontrada');
    expect(texto(tarjetas()[0])).not.toContain(' km');
  });

  it('CA7: sin resultados muestra INF-ESC-01 tal como llega', async () => {
    const peticion = await abrir();

    await responder(
      peticion,
      respuesta({
        resultados: [],
        codigo: 'INF-ESC-01',
        mensaje: 'Mensaje INF-ESC-01 del backend',
      }),
    );

    expect(texto(pagina.querySelector('.informacion'))).toBe('Mensaje INF-ESC-01 del backend');
    expect(texto(pagina.querySelector('.conteo'))).toBe('0 canchas encontradas a 5 km o menos');
    expect(tarjetas()).toHaveLength(0);
  });

  it('CA8: Ver escenario lleva al perfil del escenario sin mostrar el id', async () => {
    const peticion = await abrir();
    await responder(peticion, respuesta());

    expect(pagina.textContent).not.toContain('e1');
    const enlace = tarjetas()[0].querySelector<HTMLAnchorElement>('a');
    expect(texto(enlace)).toBe('Ver escenario');
    enlace!.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/escenarios/e1');
    // La ficha de HU19 pide el perfil al llegar: aquí solo importa que se haya llegado a ella
    backend.expectOne(`${environment.apiUrl}/escenarios/e1/perfil`);
  });

  it('AG-20: la calificación solo se muestra si llega, con un decimal', async () => {
    const peticion = await abrir();
    await responder(
      peticion,
      respuesta({ resultados: [CANCHA_1, { ...CANCHA_A, calificacionPromedio: 4 }] }),
    );

    const [sinReseñas, conReseñas] = tarjetas();
    expect(sinReseñas.querySelector('.calificacion')).toBeNull();
    expect(texto(conReseñas.querySelector('.calificacion'))).toContain('4,0');
  });

  it('AG-10: sin respuesta del backend muestra ERR-GEN-07', async () => {
    const peticion = await abrir();
    await responder(peticion, null, 500);

    expect(texto(pagina.querySelector('.aviso'))).toBe(mensajes.texto('ERR-GEN-07'));
    expect(pagina.querySelector('.conteo')).toBeNull();
  });

  describe('filtros', () => {
    it('CA1: el radio elegido se envía y sus límites salen de la respuesta', async () => {
      await abrirConResultados({ radioMinimoKm: 2, radioMaximoKm: 20, radioKm: 6 });

      const slider = await material.getHarness(MatSliderHarness);
      expect(await slider.isDisabled()).toBe(false);
      expect(await slider.getMinValue()).toBe(2);
      expect(await slider.getMaxValue()).toBe(20);
      const pulgar = await slider.getEndThumb();
      expect(await pulgar.getValue()).toBe(6);
      expect(texto(pagina.querySelector('.radio__ayuda'))).toBe('Entre 2 y 20 km.');

      await pulgar.setValue(10);
      harness.detectChanges();
      expect(texto(pagina.querySelector('.radio__valor'))).toBe('10 km');
      const peticion = await pulsarBuscar();

      expect(peticion.request.params.get('radioKm')).toBe('10');
      expect(peticion.request.params.get('latitud')).toBe('6.15');
      expect(peticion.request.params.get('longitud')).toBe('-75.37');
      await responder(peticion, respuesta({ radioKm: 10 }));
    });

    it('P-P1: elegir un filtro no busca; solo «Buscar»', async () => {
      await abrirConResultados();

      await elegir('tipoCanchaId', 'Fútbol 7');
      backend.expectNone(URL_BUSQUEDA);

      await responder(await pulsarBuscar(), respuesta());
    });

    it('CA2: sin permiso de ubicación queda «Por ciudad», con el radio deshabilitado', async () => {
      ubicacion = () => of(null);
      await abrirConResultados({ radioKm: null });

      const porCiudad = await material.getHarness(
        MatButtonToggleHarness.with({ text: /Por ciudad/ }),
      );
      expect(await porCiudad.isChecked()).toBe(true);
      expect(await (await material.getHarness(MatSliderHarness)).isDisabled()).toBe(true);
    });

    it('CA2: «Por ciudad» no envía la ubicación ni el radio, y «Cerca de mí» vuelve a pedirla', async () => {
      await abrirConResultados();

      await (
        await material.getHarness(MatButtonToggleHarness.with({ text: /Por ciudad/ }))
      ).check();
      let peticion = await pulsarBuscar();
      expect(peticion.request.params.keys()).toEqual([]);
      await responder(peticion, respuesta({ radioKm: null }));

      // Esta vez el jugador niega el permiso: vuelve a «Por ciudad»
      ubicacion = () => of(null);
      const cerca = await material.getHarness(MatButtonToggleHarness.with({ text: /Cerca de mí/ }));
      await cerca.check();
      harness.detectChanges();
      expect(await cerca.isChecked()).toBe(false);
      peticion = await pulsarBuscar();
      expect(peticion.request.params.has('latitud')).toBe(false);
      await responder(peticion, respuesta({ radioKm: null }));
    });

    it('CA3: filtra por departamento y ciudad', async () => {
      await abrirConResultados();
      expect(await (await lista('ciudadId')).isDisabled()).toBe(true);

      await elegir('departamentoId', 'Antioquia');
      backend.expectOne(`${URL_DEPARTAMENTOS}/d1/ciudades`).flush([
        { id: 'ci1', nombre: 'Marinilla' },
        { id: 'ci2', nombre: 'Rionegro' },
      ]);
      await harness.fixture.whenStable();
      expect(await (await lista('ciudadId')).isDisabled()).toBe(false);
      await elegir('ciudadId', 'Rionegro');

      let peticion = await pulsarBuscar();
      expect(peticion.request.params.get('departamentoId')).toBe('d1');
      expect(peticion.request.params.get('ciudadId')).toBe('ci2');
      await responder(peticion, respuesta());

      // Al cambiar el departamento se limpia la ciudad
      await elegir('departamentoId', 'Caldas');
      backend
        .expectOne(`${URL_DEPARTAMENTOS}/d2/ciudades`)
        .flush([{ id: 'ci3', nombre: 'Manizales' }]);
      peticion = await pulsarBuscar();
      expect(peticion.request.params.get('departamentoId')).toBe('d2');
      expect(peticion.request.params.has('ciudadId')).toBe(false);
      await responder(peticion, respuesta());
    });

    it('CA4: filtra por tipo de cancha', async () => {
      await abrirConResultados();

      await elegir('tipoCanchaId', 'Fútbol 7');
      const peticion = await pulsarBuscar();

      expect(peticion.request.params.get('tipoCanchaId')).toBe('t7');
      await responder(peticion, respuesta());
    });

    it('CA5: envía la fecha y la hora elegidas', async () => {
      await abrirConResultados({ fechaMinima: '2026-12-10', fechaMaxima: '2026-12-12' });
      expect(await (await lista('hora')).isDisabled()).toBe(true);

      const fecha = await lista('fecha');
      await fecha.open();
      // «Cualquiera» y los tres días de fechaMinima a fechaMaxima
      expect(await fecha.getOptions()).toHaveLength(4);
      await fecha.clickOptions({ text: /12 dic/ });
      await harness.fixture.whenStable();
      expect(await (await lista('hora')).isDisabled()).toBe(false);
      await elegir('hora', '18:00');

      const peticion = await pulsarBuscar();
      expect(peticion.request.params.get('fecha')).toBe('2026-12-12');
      expect(peticion.request.params.get('hora')).toBe('18:00');
      await responder(peticion, respuesta());

      // Al quitar la fecha se quita la hora
      await elegir('fecha', 'Cualquiera');
      expect(await (await lista('hora')).isDisabled()).toBe(true);
      const sinFecha = await pulsarBuscar();
      expect(sinFecha.request.params.has('fecha')).toBe(false);
      expect(sinFecha.request.params.has('hora')).toBe(false);
      await responder(sinFecha, respuesta());
    });

    // Una prueba por zona: el mismo día tiene que verse igual en Bogotá y en Tokio
    for (const zona of ['America/Bogota', 'Asia/Tokyo']) {
      it(`P-P6: el día del calendario no cambia con la zona horaria del dispositivo (${zona})`, async () => {
        const proceso = (
          globalThis as unknown as { process: { env: Record<string, string | undefined> } }
        ).process;
        const zonaOriginal = proceso.env['TZ'];
        proceso.env['TZ'] = zona;
        try {
          // Sin esto la prueba no probaría nada: la zona del proceso tiene que haber cambiado de verdad
          expect(new Date(Date.UTC(2026, 11, 10)).getDate()).toBe(zona === 'Asia/Tokyo' ? 10 : 9);

          await abrirConResultados({ fechaMinima: '2026-12-10', fechaMaxima: '2026-12-10' });
          const fecha = await lista('fecha');
          await fecha.open();
          const [, primera] = await fecha.getOptions();
          // El 10 de diciembre de 2026 es jueves
          expect(await primera.getText()).toMatch(/^jue\.? 10 dic\.?$/);
          await primera.click();
          await harness.fixture.whenStable();

          const peticion = await pulsarBuscar();
          expect(peticion.request.params.get('fecha')).toBe('2026-12-10');
          await responder(peticion, respuesta());
        } finally {
          proceso.env['TZ'] = zonaOriginal;
        }
      });
    }

    it('CA6: muestra ERR-HOR-10 del backend y quita los resultados', async () => {
      await abrirConResultados();
      await elegir('fecha', /9 dic/);

      const error: RespuestaError = {
        errores: [{ codigo: 'ERR-HOR-10', mensaje: 'Mensaje ERR-HOR-10 del backend' }],
      };
      await responder(await pulsarBuscar(), error, 422);

      expect(texto(pagina.querySelector('.aviso'))).toBe('Mensaje ERR-HOR-10 del backend');
      expect(tarjetas()).toHaveLength(0);
      expect(pagina.querySelector('.conteo')).toBeNull();
      // AG-04: los filtros elegidos se conservan
      expect(await (await lista('fecha')).getValueText()).toMatch(/9 dic/);
    });

    it('CA11: muestra ERR-GEN-04 del backend', async () => {
      await abrirConResultados();

      const error: RespuestaError = {
        errores: [{ codigo: 'ERR-GEN-04', mensaje: 'Mensaje ERR-GEN-04 del backend' }],
      };
      await responder(await pulsarBuscar(), error, 400);

      expect(texto(pagina.querySelector('.aviso'))).toBe('Mensaje ERR-GEN-04 del backend');
      expect(tarjetas()).toHaveLength(0);
    });

    it('AG-21: en el celular «Mostrar filtros» abre el panel y «Buscar» lo cierra', async () => {
      await abrirConResultados();
      const boton = pagina.querySelector<HTMLButtonElement>('.mostrar-filtros')!;
      const panel = pagina.querySelector('.filtros')!;
      expect(texto(boton)).toContain('Mostrar filtros');
      expect(panel.classList).not.toContain('filtros--abiertos');

      boton.click();
      harness.detectChanges();
      expect(texto(boton)).toContain('Ocultar filtros');
      expect(boton.getAttribute('aria-expanded')).toBe('true');
      expect(panel.classList).toContain('filtros--abiertos');

      await responder(await pulsarBuscar(), respuesta());
      expect(panel.classList).not.toContain('filtros--abiertos');
    });

    it('si no se pueden cargar los tipos de cancha, avisa y la búsqueda funciona igual', async () => {
      harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/canchas');
      pagina = harness.routeNativeElement!;
      backend.expectOne(URL_DEPARTAMENTOS).flush(DEPARTAMENTOS);
      backend.expectOne(URL_TIPOS).flush(null, { status: 500, statusText: 'Error' });
      await responder(pedidoBusqueda(), respuesta());

      expect(texto(pagina.querySelector('.filtros .aviso'))).toBe(mensajes.texto('ERR-GEN-07'));
      expect(tarjetas()).toHaveLength(2);
    });
  });

  describe('mapa', () => {
    it('CA1: en el computador el mapa recibe el punto del jugador, el radio aplicado y los resultados', async () => {
      computador = true;
      await abrirConResultados();

      const mapa = harness.fixture.debugElement.query(
        (n) => n.componentInstance instanceof MapaBusqueda,
      )?.componentInstance as MapaBusqueda;
      expect(mapa.jugador()).toEqual(JUGADOR);
      expect(mapa.radioKm()).toBe(5);
      expect(mapa.resultados()).toEqual([CANCHA_1, CANCHA_A]);
    });

    it('AG-21: en el celular no se muestra el mapa, como en el prototipo', async () => {
      await abrirConResultados();

      expect(pagina.querySelector('app-mapa-busqueda')).toBeNull();
    });

    it('CA2: «Por ciudad» no le pasa al mapa el punto del jugador', async () => {
      computador = true;
      await abrirConResultados();
      await (
        await material.getHarness(MatButtonToggleHarness.with({ text: /Por ciudad/ }))
      ).check();
      await responder(await pulsarBuscar(), respuesta({ radioKm: null }));

      const mapa = harness.fixture.debugElement.query(
        (n) => n.componentInstance instanceof MapaBusqueda,
      )?.componentInstance as MapaBusqueda;
      expect(mapa.jugador()).toBeNull();
      expect(mapa.radioKm()).toBeNull();
    });
  });
});
