import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { TipoCancha } from './canchas.service';
import { TiposCanchaService } from './tipos-cancha.service';

// El backend es TipoCanchaController; aquí lo reemplaza HttpTestingController
describe('TiposCanchaService', () => {
  const urlTipos = `${environment.apiUrl}/tipos-cancha`;

  let tipos: TiposCanchaService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    tipos = TestBed.inject(TiposCanchaService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('CA1: lista los tipos tal como llegan, ordenados por el backend', async () => {
    const lista: TipoCancha[] = [
      { id: 't11', codigo: 'F11', nombre: 'Fútbol 11', capacidadJugadores: 22 },
      { id: 't5', codigo: 'F5', nombre: 'Fútbol 5', capacidadJugadores: 10 },
    ];
    const respuesta = firstValueFrom(tipos.listar());

    const peticion = backend.expectOne(urlTipos);
    expect(peticion.request.method).toBe('GET');
    peticion.flush(lista);

    expect(await respuesta).toEqual(lista);
  });

  it('CA1: registra sin espacios sobrantes y devuelve EXI-TCA-01', async () => {
    const respuesta = firstValueFrom(
      tipos.registrar({ codigo: ' F8 ', nombre: '  Fútbol 8 ', capacidadJugadores: 16 }),
    );

    const peticion = backend.expectOne(urlTipos);
    expect(peticion.request.method).toBe('POST');
    // AG-06: como el constructor de SolicitudRegistroTipoCancha. El id no se envía: lo pone el servidor
    expect(peticion.request.body).toEqual({ codigo: 'F8', nombre: 'Fútbol 8', capacidadJugadores: 16 });
    peticion.flush(
      { codigo: 'EXI-TCA-01', mensaje: 'El tipo de cancha se registró correctamente.', id: 't8' },
      { status: 201, statusText: 'Created' },
    );

    expect(await respuesta).toBe('El tipo de cancha se registró correctamente.');
  });

  it('CA4: deja pasar el error del backend sin cambiarlo', async () => {
    const respuesta = firstValueFrom(
      tipos.registrar({ codigo: 'F5', nombre: 'Fútbol 5', capacidadJugadores: 10 }),
    );
    const error = { errores: [{ codigo: 'ERR-TCA-02', mensaje: 'Ya existe un tipo de cancha con el código F5.' }] };

    backend.expectOne(urlTipos).flush(error, { status: 422, statusText: 'Unprocessable Content' });

    await expect(respuesta).rejects.toSatisfy((e: HttpErrorResponse) => e.status === 422 && e.error === error);
  });

  describe('CA8: código disponible', () => {
    it('pregunta por el código sin espacios sobrantes y devuelve null si está libre', async () => {
      const respuesta = firstValueFrom(tipos.codigoDisponible(' F8  '));

      const peticion = backend.expectOne((r) => r.url === `${urlTipos}/codigo-disponible`);
      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.params.get('codigo')).toBe('F8');
      peticion.flush({ disponible: true });

      expect(await respuesta).toBeNull();
    });

    it('devuelve el mensaje de ERR-TCA-02 tal como llega si ya existe', async () => {
      const respuesta = firstValueFrom(tipos.codigoDisponible('F5'));

      backend.expectOne((r) => r.url === `${urlTipos}/codigo-disponible`).flush({
        disponible: false,
        codigo: 'ERR-TCA-02',
        mensaje: 'Ya existe un tipo de cancha con el código F5.',
      });

      expect(await respuesta).toBe('Ya existe un tipo de cancha con el código F5.');
    });
  });

  describe('HU16: modificar', () => {
    it('CA1: envía PUT con el id en la ruta, sin espacios sobrantes, y devuelve EXI-TCA-02 con el tipo guardado', async () => {
      const respuesta = firstValueFrom(
        tipos.modificar('t5', { codigo: ' f6 ', nombre: '  Fútbol 6 ', capacidadJugadores: 12 }),
      );
      const guardado: TipoCancha = {
        id: 't5',
        codigo: 'F6',
        nombre: 'Fútbol 6',
        capacidadJugadores: 12,
      };

      const peticion = backend.expectOne(`${urlTipos}/t5`);
      expect(peticion.request.method).toBe('PUT');
      // AG-06: como el constructor de SolicitudModificarTipoCancha. El id va en la ruta, no en el cuerpo
      expect(peticion.request.body).toEqual({
        codigo: 'f6',
        nombre: 'Fútbol 6',
        capacidadJugadores: 12,
      });
      peticion.flush({
        codigo: 'EXI-TCA-02',
        mensaje: 'El tipo de cancha se modificó correctamente.',
        tipoCancha: guardado,
      });

      // AG-04: el tipo como quedó guardado (el código en mayúsculas lo pone el backend)
      expect(await respuesta).toEqual({
        mensaje: 'El tipo de cancha se modificó correctamente.',
        tipoCancha: guardado,
      });
    });

    it('CA5: deja pasar el error del backend sin cambiarlo', async () => {
      const respuesta = firstValueFrom(
        tipos.modificar('t5', { codigo: 'F7', nombre: 'Fútbol 5', capacidadJugadores: 10 }),
      );
      const error = {
        errores: [
          { codigo: 'ERR-TCA-06', mensaje: 'Ya existe otro tipo de cancha con el código F7.' },
        ],
      };

      backend
        .expectOne(`${urlTipos}/t5`)
        .flush(error, { status: 422, statusText: 'Unprocessable Content' });

      await expect(respuesta).rejects.toSatisfy(
        (e: HttpErrorResponse) => e.status === 422 && e.error === error,
      );
    });
  });
});
