import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { UbicacionService } from './ubicacion.service';

// El backend es UbicacionController (GET /api/departamentos y /api/departamentos/{id}/ciudades);
// aquí lo reemplaza HttpTestingController
describe('UbicacionService', () => {
  let ubicacion: UbicacionService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    ubicacion = TestBed.inject(UbicacionService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('lista los departamentos tal como llegan', async () => {
    const respuesta = firstValueFrom(ubicacion.departamentos());

    const peticion = backend.expectOne(`${environment.apiUrl}/departamentos`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush([{ id: 'd1', nombre: 'Antioquia' }]);

    expect(await respuesta).toEqual([{ id: 'd1', nombre: 'Antioquia' }]);
  });

  it('CA6: pide solo las ciudades del departamento elegido', async () => {
    const respuesta = firstValueFrom(ubicacion.ciudades('d1'));

    const peticion = backend.expectOne(`${environment.apiUrl}/departamentos/d1/ciudades`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush([
      { id: 'c1', nombre: 'Marinilla' },
      { id: 'c2', nombre: 'Rionegro' },
    ]);

    expect(await respuesta).toEqual([
      { id: 'c1', nombre: 'Marinilla' },
      { id: 'c2', nombre: 'Rionegro' },
    ]);
  });
});
