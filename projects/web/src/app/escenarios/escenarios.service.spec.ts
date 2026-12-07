import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { EscenariosService } from './escenarios.service';

// El backend es EscenarioController (GET /api/escenarios/{id}, de HU8); aquí lo reemplaza HttpTestingController
describe('EscenariosService', () => {
  let escenarios: EscenariosService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    escenarios = TestBed.inject(EscenariosService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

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
});
