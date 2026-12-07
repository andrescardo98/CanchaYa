import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Cancha, CanchasService, TipoCancha } from './canchas.service';

// El backend es CanchaController; aquí lo reemplaza HttpTestingController
describe('CanchasService', () => {
  const escenarioId = '6f1c2a34-0000-4000-8000-000000000001';
  const urlCanchas = `${environment.apiUrl}/escenarios/${escenarioId}/canchas`;

  let canchas: CanchasService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    canchas = TestBed.inject(CanchasService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('CA1: lista las canchas del escenario tal como llegan', async () => {
    const lista: Cancha[] = [
      { id: 'c1', nombre: 'Cancha 1', tipoCanchaId: 't5', precioHora: 80000, estado: 'DISPONIBLE' },
      { id: 'c4', nombre: 'Cancha 4', tipoCanchaId: 't5', precioHora: 75000, estado: 'INACTIVA' },
    ];
    const respuesta = firstValueFrom(canchas.listar(escenarioId));

    const peticion = backend.expectOne(urlCanchas);
    expect(peticion.request.method).toBe('GET');
    peticion.flush(lista);

    expect(await respuesta).toEqual(lista);
  });

  it('CA1: registra con el nombre sin espacios sobrantes y devuelve EXI-CAN-01', async () => {
    const respuesta = firstValueFrom(
      canchas.registrar(escenarioId, { nombre: '  Cancha 4 ', tipoCanchaId: 't5', precioHora: 80000 }),
    );

    const peticion = backend.expectOne(urlCanchas);
    expect(peticion.request.method).toBe('POST');
    // AG-06: como el constructor de SolicitudRegistroCancha. El id y el estado no se envían: los pone el servidor
    expect(peticion.request.body).toEqual({ nombre: 'Cancha 4', tipoCanchaId: 't5', precioHora: 80000 });
    peticion.flush(
      { codigo: 'EXI-CAN-01', mensaje: 'La cancha se registró correctamente.', id: 'c5' },
      { status: 201, statusText: 'Created' },
    );

    expect(await respuesta).toBe('La cancha se registró correctamente.');
  });

  it('CA5: deja pasar el error del backend sin cambiarlo', async () => {
    const respuesta = firstValueFrom(
      canchas.registrar(escenarioId, { nombre: 'Cancha 1', tipoCanchaId: 't5', precioHora: 80000 }),
    );
    const error = { errores: [{ codigo: 'ERR-CAN-03', mensaje: 'Ya existe una cancha llamada Cancha 1 en este escenario.' }] };

    backend.expectOne(urlCanchas).flush(error, { status: 422, statusText: 'Unprocessable Content' });

    await expect(respuesta).rejects.toSatisfy((e: HttpErrorResponse) => e.status === 422 && e.error === error);
  });

  describe('CA8: nombre disponible', () => {
    it('pregunta por el nombre sin espacios sobrantes y devuelve null si está libre', async () => {
      const respuesta = firstValueFrom(canchas.nombreDisponible(escenarioId, ' Cancha 5  '));

      const peticion = backend.expectOne((r) => r.url === `${urlCanchas}/nombre-disponible`);
      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.params.get('nombre')).toBe('Cancha 5');
      peticion.flush({ disponible: true });

      expect(await respuesta).toBeNull();
    });

    it('devuelve el mensaje de ERR-CAN-03 tal como llega si ya existe', async () => {
      const respuesta = firstValueFrom(canchas.nombreDisponible(escenarioId, 'cancha 1'));

      backend.expectOne((r) => r.url === `${urlCanchas}/nombre-disponible`).flush({
        disponible: false,
        codigo: 'ERR-CAN-03',
        mensaje: 'Ya existe una cancha llamada cancha 1 en este escenario.',
      });

      expect(await respuesta).toBe('Ya existe una cancha llamada cancha 1 en este escenario.');
    });
  });

  it('CA10: trae los tipos de cancha del catálogo', async () => {
    const tipos: TipoCancha[] = [
      { id: 't5', codigo: 'F5', nombre: 'Fútbol 5', capacidadJugadores: 10 },
      { id: 't7', codigo: 'F7', nombre: 'Fútbol 7', capacidadJugadores: 14 },
    ];
    const respuesta = firstValueFrom(canchas.tiposCancha());

    const peticion = backend.expectOne(`${environment.apiUrl}/tipos-cancha`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush(tipos);

    expect(await respuesta).toEqual(tipos);
  });
});
