import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { DatosPerfil, DatosRegistro, Perfil, UsuariosService } from './usuarios.service';

// El backend es UsuarioController (POST /api/usuarios, GET /api/usuarios/correo-disponible y,
// para HU3, GET y PUT /api/usuarios/{id});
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

  describe('HU3 · perfil', () => {
    const id = '5b1d6f0e-3c2a-4f7e-9a1b-2c3d4e5f6a7b';
    const perfil: Perfil = {
      id,
      nombre: 'Santiago Ramírez',
      correoElectronico: 'santiago@correo.com',
      numeroCelular: '+573004567812',
      tipoDocumento: 'CC',
      numeroDocumento: '1036654321',
      rol: 'JUGADOR',
    };
    const cambios: DatosPerfil = {
      nombre: '  Santiago Ramírez Gómez ',
      correoElectronico: ' santiago.ramirez@correo.com ',
      numeroCelular: ' +573001112233 ',
      nuevaContrasena: ' Clave2026 ',
    };

    it('CA1: consultarPerfil pide GET /usuarios/{id} y devuelve el perfil', async () => {
      const respuesta = firstValueFrom(usuarios.consultarPerfil(id));

      const peticion = backend.expectOne(`${environment.apiUrl}/usuarios/${id}`);
      expect(peticion.request.method).toBe('GET');
      peticion.flush({ perfil });

      expect(await respuesta).toEqual(perfil);
    });

    it('CA1: actualizarPerfil hace PUT /usuarios/{id} con los datos recortados, menos la contraseña, sin documento ni rol (P4)', async () => {
      const respuesta = firstValueFrom(usuarios.actualizarPerfil(id, cambios));

      const peticion = backend.expectOne(`${environment.apiUrl}/usuarios/${id}`);
      expect(peticion.request.method).toBe('PUT');
      // AG-06: como SolicitudActualizarPerfil, se recorta todo menos la contraseña
      expect(peticion.request.body).toEqual({
        nombre: 'Santiago Ramírez Gómez',
        correoElectronico: 'santiago.ramirez@correo.com',
        numeroCelular: '+573001112233',
        nuevaContrasena: ' Clave2026 ',
      });
      const actualizado = { ...perfil, nombre: 'Santiago Ramírez Gómez' };
      peticion.flush({ codigo: 'EXI-USU-02', mensaje: 'Su perfil se actualizó correctamente.', perfil: actualizado });

      expect(await respuesta).toEqual({ mensaje: 'Su perfil se actualizó correctamente.', perfil: actualizado });
    });

    it('CA4: con la nueva contraseña vacía no envía nuevaContrasena', () => {
      usuarios.actualizarPerfil(id, { ...cambios, nuevaContrasena: '' }).subscribe();

      const peticion = backend.expectOne(`${environment.apiUrl}/usuarios/${id}`);
      expect(peticion.request.body).not.toHaveProperty('nuevaContrasena');
      peticion.flush({ codigo: 'EXI-USU-02', mensaje: 'ok', perfil });
    });

    it('CA6: deja pasar el error del backend para que la pantalla lo muestre', async () => {
      const respuesta = firstValueFrom(usuarios.consultarPerfil(id));
      backend.expectOne(`${environment.apiUrl}/usuarios/${id}`).flush(
        { errores: [{ codigo: 'ERR-USU-09', mensaje: 'No tiene permiso para modificar el perfil de otro usuario.' }] },
        { status: 403, statusText: 'Forbidden' },
      );

      await expect(respuesta).rejects.toMatchObject({ status: 403 });
    });
  });
});
