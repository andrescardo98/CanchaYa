import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { BusquedaCanchasService, RespuestaBusquedaCanchas } from './busqueda-canchas.service';

const URL = `${environment.apiUrl}/canchas/busqueda`;

const RESPUESTA: RespuestaBusquedaCanchas = {
  resultados: [
    {
      escenarioId: 'e1',
      nombreEscenario: 'Canchas La 70',
      latitud: 6.155123,
      longitud: -75.374456,
      canchaId: 'c1',
      nombreCancha: 'Cancha 1',
      tipoCancha: 'Fútbol 5',
      precioHora: 80000,
      distanciaKm: 2.4,
      calificacionPromedio: null,
    },
  ],
  radioKm: 5,
  radioMinimoKm: 1,
  radioMaximoKm: 30,
  fechaMinima: '2026-12-09',
  fechaMaxima: '2027-01-08',
  codigo: null,
  mensaje: null,
};

// El backend es BusquedaCanchasController (GET /api/canchas/busqueda); aquí lo reemplaza HttpTestingController
describe('BusquedaCanchasService', () => {
  let servicio: BusquedaCanchasService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(BusquedaCanchasService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('CA1 y CA10: envía la ubicación sin radio para que el backend use el de por defecto', async () => {
    const respuesta = firstValueFrom(
      servicio.buscar({ latitud: 6.155123, longitud: -75.374456, radioKm: null }),
    );

    const peticion = backend.expectOne((p) => p.url === URL);
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.keys().sort()).toEqual(['latitud', 'longitud']);
    expect(peticion.request.params.get('latitud')).toBe('6.155123');
    expect(peticion.request.params.get('longitud')).toBe('-75.374456');
    peticion.flush(RESPUESTA);

    expect(await respuesta).toEqual(RESPUESTA);
  });

  it('CA2: sin filtros no envía ningún parámetro', async () => {
    const respuesta = firstValueFrom(servicio.buscar({}));

    const peticion = backend.expectOne((p) => p.url === URL);
    expect(peticion.request.params.keys()).toEqual([]);
    peticion.flush({ ...RESPUESTA, radioKm: null, codigo: 'INF-ESC-03', mensaje: 'Sin ubicación' });

    expect((await respuesta).mensaje).toBe('Sin ubicación');
  });

  it('CA1, CA3 a CA5: envía todos los filtros con valor, la fecha y la hora tal como llegan', () => {
    servicio
      .buscar({
        latitud: 6.15,
        longitud: -75.37,
        radioKm: 10,
        departamentoId: 'd1',
        ciudadId: 'ci1',
        tipoCanchaId: 't1',
        fecha: '2026-12-10',
        hora: '18:00',
      })
      .subscribe();

    const peticion = backend.expectOne((p) => p.url === URL);
    const params = peticion.request.params;
    expect(params.get('radioKm')).toBe('10');
    expect(params.get('departamentoId')).toBe('d1');
    expect(params.get('ciudadId')).toBe('ci1');
    expect(params.get('tipoCanchaId')).toBe('t1');
    expect(params.get('fecha')).toBe('2026-12-10');
    expect(params.get('hora')).toBe('18:00');
    peticion.flush(RESPUESTA);
  });

  it('no envía los filtros vacíos (null o texto vacío)', () => {
    servicio.buscar({ departamentoId: '', ciudadId: null, fecha: null, hora: null }).subscribe();

    const peticion = backend.expectOne((p) => p.url === URL);
    expect(peticion.request.params.keys()).toEqual([]);
    peticion.flush(RESPUESTA);
  });
});
