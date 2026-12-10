import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import localeEsCo from '@angular/common/locales/es-CO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { CanchaEncontrada, RespuestaBusquedaCanchas } from '../busqueda-canchas.service';
import { Punto } from '../mapa-ubicacion/mapa-ubicacion';
import { UbicacionJugadorService } from '../ubicacion-jugador.service';

const URL_BUSQUEDA = `${environment.apiUrl}/canchas/busqueda`;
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

  beforeEach(() => {
    // Números y precios como en app.config.ts: «1,2» y «$ 80.000»
    registerLocaleData(localeEsCo);
    ubicacion = () => of(JUGADOR);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'es-CO' },
        { provide: UbicacionJugadorService, useValue: { ubicacion: () => ubicacion() } },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);
  });

  afterEach(() => backend.verify());

  /** Abre /canchas sin sesión (CA9); la búsqueda automática queda esperando respuesta. */
  async function abrir(): Promise<TestRequest> {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/canchas');
    harness.detectChanges();
    pagina = harness.routeNativeElement!;
    return backend.expectOne((r) => r.method === 'GET' && r.url === URL_BUSQUEDA);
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
});
