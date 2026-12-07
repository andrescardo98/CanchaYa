import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Horario, HorariosService } from './horarios.service';

// El backend es HorarioController (GET y POST /api/escenarios/{escenarioId}/horarios); aquí lo reemplaza HttpTestingController
describe('HorariosService', () => {
  let horarios: HorariosService;
  let backend: HttpTestingController;

  const url = `${environment.apiUrl}/escenarios/e1/horarios`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    horarios = TestBed.inject(HorariosService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('CA1: listar pide los horarios del escenario y los devuelve tal como llegan', async () => {
    const lista: Horario[] = [
      { id: 'h1', diaSemana: 'LUNES', horaInicio: '06:00', horaFin: '12:00' },
      { id: 'h2', diaSemana: 'LUNES', horaInicio: '14:00', horaFin: '23:00' },
    ];
    const respuesta = firstValueFrom(horarios.listar('e1'));

    const peticion = backend.expectOne(url);
    expect(peticion.request.method).toBe('GET');
    peticion.flush(lista);

    expect(await respuesta).toEqual(lista);
  });

  it('CA1: definir envía el día y las horas y devuelve el mensaje EXI-HOR-01', async () => {
    const respuesta = firstValueFrom(
      horarios.definir('e1', { diaSemana: 'MARTES', horaInicio: '16:00', horaFin: '23:00' }),
    );

    const peticion = backend.expectOne(url);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ diaSemana: 'MARTES', horaInicio: '16:00', horaFin: '23:00' });
    peticion.flush(
      {
        codigo: 'EXI-HOR-01',
        mensaje: 'El horario de atención se definió correctamente.',
        horario: { id: 'h3', diaSemana: 'MARTES', horaInicio: '16:00', horaFin: '23:00' },
      },
      { status: 201, statusText: 'Created' },
    );

    expect(await respuesta).toBe('El horario de atención se definió correctamente.');
  });
});
