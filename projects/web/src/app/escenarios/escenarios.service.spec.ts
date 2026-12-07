import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  DatosRegistroEscenario,
  EscenarioAdministracion,
  EscenariosService,
} from './escenarios.service';

// El backend es EscenarioController (POST /api/escenarios, multipart, de HU5, y GET /api/escenarios/{id},
// de HU8); aquí lo reemplaza HttpTestingController
describe('EscenariosService', () => {
  let escenarios: EscenariosService;
  let backend: HttpTestingController;

  const datos: DatosRegistroEscenario = {
    nombre: '  Sintéticas San Antonio ',
    descripcion: ' Dos canchas de fútbol 5 ',
    direccion: ' Calle 10 # 20-30 ',
    ciudadId: 'c1',
    latitud: 6.153421,
    longitud: -75.374512,
    telefonoContacto: ' +573001234567 ',
    correoContacto: ' contacto@sinteticas.com ',
  };

  const foto = (nombre: string) =>
    new File([new Uint8Array([0xff, 0xd8, 0xff])], nombre, { type: 'image/jpeg' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    escenarios = TestBed.inject(EscenariosService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('CA1: envía la parte «datos» en JSON sin espacios sobrantes y una parte «fotos» por archivo, y devuelve EXI-ESC-01', async () => {
    const fotos = [foto('cancha.jpg'), foto('fachada.jpg')];
    const respuesta = firstValueFrom(escenarios.registrar(datos, fotos));

    const peticion = backend.expectOne(`${environment.apiUrl}/escenarios`);
    expect(peticion.request.method).toBe('POST');
    const cuerpo = peticion.request.body as FormData;
    expect(cuerpo).toBeInstanceOf(FormData);

    // @RequestPart("datos") lee esta parte como JSON por su tipo de contenido
    const parteDatos = cuerpo.get('datos') as Blob;
    expect(parteDatos.type).toBe('application/json');
    // AG-06: recortados como SolicitudRegistroEscenario
    expect(JSON.parse(await parteDatos.text())).toEqual({
      nombre: 'Sintéticas San Antonio',
      descripcion: 'Dos canchas de fútbol 5',
      direccion: 'Calle 10 # 20-30',
      ciudadId: 'c1',
      latitud: 6.153421,
      longitud: -75.374512,
      telefonoContacto: '+573001234567',
      correoContacto: 'contacto@sinteticas.com',
    });
    // P4: se envían todas las fotos, sin revisarlas
    expect((cuerpo.getAll('fotos') as File[]).map((archivo) => archivo.name)).toEqual([
      'cancha.jpg',
      'fachada.jpg',
    ]);

    peticion.flush(
      {
        codigo: 'EXI-ESC-01',
        mensaje:
          'El escenario se registró correctamente. Será visible para los jugadores cuando el administrador del sistema lo active.',
        id: 'e1',
      },
      { status: 201, statusText: 'Created' },
    );

    expect(await respuesta).toBe(
      'El escenario se registró correctamente. Será visible para los jugadores cuando el administrador del sistema lo active.',
    );
  });

  it('CA1: sin fotos ni opcionales, los opcionales en blanco van como null y no hay parte «fotos»', async () => {
    escenarios.registrar({ ...datos, descripcion: '   ', correoContacto: '' }, []).subscribe();

    const peticion = backend.expectOne(`${environment.apiUrl}/escenarios`);
    const cuerpo = peticion.request.body as FormData;
    expect(JSON.parse(await (cuerpo.get('datos') as Blob).text())).toMatchObject({
      descripcion: null,
      correoContacto: null,
    });
    expect(cuerpo.has('fotos')).toBe(false);
    peticion.flush(
      { codigo: 'EXI-ESC-01', mensaje: 'ok', id: 'e1' },
      { status: 201, statusText: 'Created' },
    );
  });

  it('CA3: deja pasar el error del backend para que la pantalla lo muestre', async () => {
    const respuesta = firstValueFrom(escenarios.registrar(datos, []));
    backend.expectOne(`${environment.apiUrl}/escenarios`).flush(
      {
        errores: [
          {
            codigo: 'ERR-ESC-01',
            mensaje: 'Solo un administrador de cancha puede registrar escenarios.',
          },
        ],
      },
      { status: 403, statusText: 'Forbidden' },
    );

    await expect(respuesta).rejects.toMatchObject({ status: 403 });
  });

  it('P2 de HU6: consulta el escenario y entrega el nombre y el estado para el encabezado', async () => {
    const id = '6f1c2a34-0000-4000-8000-000000000001';
    const respuesta = firstValueFrom(escenarios.consultar(id));

    const peticion = backend.expectOne(`${environment.apiUrl}/escenarios/${id}`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush({
      id,
      nombre: 'Sintéticas San Antonio',
      descripcion: 'Canchas sintéticas',
      direccion: 'Calle 1 # 2-3',
      ciudadId: 'ciudad',
      latitud: 6.15,
      longitud: -75.37,
      telefonoContacto: '+573001234567',
      correoContacto: 'escenario@dominio.com',
      fotos: [],
      estado: 'ACTIVO',
    });

    expect(await respuesta).toEqual({ id, nombre: 'Sintéticas San Antonio', estado: 'ACTIVO' });
  });

  // HU13: GET /api/escenarios?estado= y PATCH /api/escenarios/{id}/estado de EscenarioController
  describe('administración (HU13)', () => {
    const fila: EscenarioAdministracion = {
      id: 'e1',
      nombre: 'Canchas El Porvenir',
      ciudad: 'Rionegro',
      propietario: 'Carolina Ospina',
      estado: 'INACTIVO',
    };

    it('CA1: sin filtro pide GET /escenarios sin «estado» y devuelve la lista tal como llega', async () => {
      const lista = firstValueFrom(escenarios.listarAdministracion());

      const peticion = backend.expectOne(`${environment.apiUrl}/escenarios`);
      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.params.has('estado')).toBe(false);
      peticion.flush([fila]);

      expect(await lista).toEqual([fila]);
    });

    it('CA1: con filtro agrega ?estado=INACTIVO', () => {
      escenarios.listarAdministracion('INACTIVO').subscribe();

      const peticion = backend.expectOne(
        (r) => r.url === `${environment.apiUrl}/escenarios` && r.params.get('estado') === 'INACTIVO',
      );
      expect(peticion.request.method).toBe('GET');
      peticion.flush([fila]);
    });

    it('CA2, CA3: cambiarEstado hace PATCH /escenarios/{id}/estado con { estado } y devuelve el mensaje y el nuevo estado', async () => {
      const respuesta = firstValueFrom(escenarios.cambiarEstado('e1', 'ACTIVO'));

      const peticion = backend.expectOne(`${environment.apiUrl}/escenarios/e1/estado`);
      expect(peticion.request.method).toBe('PATCH');
      expect(peticion.request.body).toEqual({ estado: 'ACTIVO' });
      peticion.flush({
        codigo: 'EXI-ESC-03',
        mensaje: 'El escenario Canchas El Porvenir quedó en estado Activo.',
        id: 'e1',
        estado: 'ACTIVO',
      });

      expect(await respuesta).toEqual({
        mensaje: 'El escenario Canchas El Porvenir quedó en estado Activo.',
        estado: 'ACTIVO',
      });
    });

    it('CA7: deja pasar el error del backend para que la pantalla lo muestre', async () => {
      const respuesta = firstValueFrom(escenarios.cambiarEstado('e1', 'INACTIVO'));
      backend.expectOne(`${environment.apiUrl}/escenarios/e1/estado`).flush(
        {
          errores: [
            {
              codigo: 'ERR-ESC-14',
              mensaje:
                'No se puede inactivar el escenario porque tiene reservas confirmadas futuras en sus canchas.',
            },
          ],
        },
        { status: 422, statusText: 'Unprocessable Content' },
      );

      await expect(respuesta).rejects.toMatchObject({ status: 422 });
    });
  });
});
