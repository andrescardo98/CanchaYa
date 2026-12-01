import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { DatosRegistro, UsuariosService } from './usuarios.service';

// El backend es UsuarioController (POST /api/usuarios y GET /api/usuarios/correo-disponible);
// aquí lo reemplaza HttpTestingController
describe('UsuariosService', () => {
  let usuarios: UsuariosService;
  let backend: HttpTestingController;

  const datos: DatosRegistro = {
    nombre: '  Santiago Ramírez ',
    correoElectronico: ' santiago@correo.com  ',
    contrasena: ' Clave123 ',
    tipoDocumento: 'CC',
    numeroDocumento: ' 1036123456 ',
    numeroCelular: ' +573001234567 ',
    rol: 'JUGADOR',
    autorizacionAcudiente: false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    usuarios = TestBed.inject(UsuariosService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('CA1: registra con los datos sin espacios sobrantes, menos la contraseña, y devuelve EXI-USU-01', async () => {
    const respuesta = firstValueFrom(usuarios.registrar(datos));

    const peticion = backend.expectOne(`${environment.apiUrl}/usuarios`);
    expect(peticion.request.method).toBe('POST');
    // AG-06: se recortan los extremos de todo menos la contraseña, como SolicitudRegistro en el backend
    expect(peticion.request.body).toEqual({
      nombre: 'Santiago Ramírez',
      correoElectronico: 'santiago@correo.com',
      contrasena: ' Clave123 ',
      tipoDocumento: 'CC',
      numeroDocumento: '1036123456',
      numeroCelular: '+573001234567',
      rol: 'JUGADOR',
      autorizacionAcudiente: false,
    });
    peticion.flush(
      {
        codigo: 'EXI-USU-01',
        mensaje: 'Su cuenta se creó correctamente. Inicie sesión para continuar.',
        usuario: { id: 'id', nombre: 'Santiago Ramírez', correoElectronico: 'santiago@correo.com', rol: 'JUGADOR' },
      },
      { status: 201, statusText: 'Created' },
    );

    expect(await respuesta).toBe('Su cuenta se creó correctamente. Inicie sesión para continuar.');
  });

  it('CA13: envía la declaración del acudiente tal como se marcó', () => {
    usuarios.registrar({ ...datos, tipoDocumento: 'TI', autorizacionAcudiente: true }).subscribe();

    const peticion = backend.expectOne(`${environment.apiUrl}/usuarios`);
    expect(peticion.request.body).toMatchObject({ tipoDocumento: 'TI', autorizacionAcudiente: true });
    peticion.flush({ codigo: 'EXI-USU-01', mensaje: 'ok' }, { status: 201, statusText: 'Created' });
  });

  it('CA3: deja pasar el error del backend para que la pantalla lo muestre', async () => {
    const respuesta = firstValueFrom(usuarios.registrar(datos));
    backend.expectOne(`${environment.apiUrl}/usuarios`).flush(
      { errores: [{ codigo: 'ERR-USU-01', mensaje: 'Ya existe una cuenta registrada con este correo electrónico.' }] },
      { status: 422, statusText: 'Unprocessable Content' },
    );

    await expect(respuesta).rejects.toMatchObject({ status: 422 });
  });

  it('CA8: un correo libre responde null', async () => {
    const respuesta = firstValueFrom(usuarios.correoDisponible(' libre+prueba@correo.com '));

    // El correo va en la URL sin espacios en los extremos. El + va codificado (%2B): si no, el backend
    // lo leería como un espacio y consultaría otro correo
    const peticion = backend.expectOne(
      (p) =>
        p.url === `${environment.apiUrl}/usuarios/correo-disponible` &&
        p.params.get('correoElectronico') === 'libre+prueba@correo.com',
    );
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.urlWithParams).toContain('libre%2Bprueba@correo.com');
    peticion.flush({ disponible: true });

    expect(await respuesta).toBeNull();
  });

  it('CA8: un correo registrado responde el mensaje ERR-USU-01 tal como llega', async () => {
    const respuesta = firstValueFrom(usuarios.correoDisponible('santiago@correo.com'));

    backend
      .expectOne((p) => p.url === `${environment.apiUrl}/usuarios/correo-disponible`)
      .flush({
        disponible: false,
        codigo: 'ERR-USU-01',
        mensaje: 'Ya existe una cuenta registrada con este correo electrónico.',
      });

    expect(await respuesta).toBe('Ya existe una cuenta registrada con este correo electrónico.');
  });
});
