import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { MensajesService } from '../../core/mensajes.service';
import { Horario } from '../horarios.service';
import { HorariosEscenario } from './horarios-escenario';

const ESCENARIO_ID = '6f1c2a34-0000-4000-8000-000000000001';
const URL_ESCENARIO = `${environment.apiUrl}/escenarios/${ESCENARIO_ID}`;
const URL_HORARIOS = `${URL_ESCENARIO}/horarios`;

const ESCENARIO = { id: ESCENARIO_ID, nombre: 'Sintéticas San Antonio', estado: 'ACTIVO' };

// Como los ordena el backend: de lunes a domingo y por hora
const HORARIOS: Horario[] = [
  { id: 'h1', diaSemana: 'LUNES', horaInicio: '06:00', horaFin: '12:00' },
  { id: 'h2', diaSemana: 'LUNES', horaInicio: '14:00', horaFin: '23:00' },
  { id: 'h3', diaSemana: 'MIERCOLES', horaInicio: '16:00', horaFin: '23:00' },
  { id: 'h4', diaSemana: 'SABADO', horaInicio: '08:00', horaFin: '22:00' },
];

// El backend (HorarioController y EscenarioController) lo reemplaza HttpTestingController. La ruta se
// declara aquí sin el sesionGuard de /mis-escenarios: eso lo revisa app.routes.spec.ts.
describe('HorariosEscenario', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let pagina: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mis-escenarios/:escenarioId/horarios', component: HorariosEscenario },
          { path: 'mis-escenarios', children: [] },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/mis-escenarios/${ESCENARIO_ID}/horarios`);
    pagina = harness.routeNativeElement!;
  });

  afterEach(() => backend.verify());

  /** Responde las dos consultas que hace la pantalla al abrir. */
  function cargar(horarios: Horario[] = HORARIOS) {
    backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
    backend.expectOne(URL_HORARIOS).flush(horarios);
    harness.detectChanges();
  }

  /** Responde una consulta de la carga con un error del backend en el formato RespuestaError. */
  function fallar(url: string, status: number, codigo: string, mensaje: string) {
    backend.expectOne(url).flush({ errores: [{ codigo, mensaje }] }, { status, statusText: 'Error' });
  }

  function sinListaNiFormulario() {
    expect(pagina.querySelector('.semana')).toBeNull();
    expect(pagina.querySelector('form')).toBeNull();
  }

  function texto(elemento: Element | null | undefined): string | undefined {
    return elemento?.textContent?.replace(/\s+/g, ' ').trim();
  }

  /** Cada día de la lista con sus horarios, o con el mensaje de día vacío. */
  function dias(): { dia: string; horarios: string[]; vacio?: string }[] {
    return [...pagina.querySelectorAll('.dia')].map((fila) => ({
      dia: texto(fila.querySelector('.dia__nombre'))!,
      horarios: [...fila.querySelectorAll('.horario')].map((p) => texto(p)!),
      vacio: texto(fila.querySelector('.dia__vacio')),
    }));
  }

  it('P2: muestra el nombre y el estado del escenario en el encabezado', () => {
    cargar();

    expect(texto(pagina.querySelector('.escenario__nombre'))).toBe('Sintéticas San Antonio');
    expect(texto(pagina.querySelector('.escenario .etiqueta'))).toBe(mensajes.estado('ACTIVO'));
  });

  it('CA1: muestra los siete días de lunes a domingo con sus horarios, e INF-HOR-02 en los que no tienen', () => {
    cargar();

    const vacio = mensajes.texto('INF-HOR-02');
    expect(dias()).toEqual([
      { dia: 'lunes', horarios: ['06:00 a 12:00', '14:00 a 23:00'], vacio: undefined },
      { dia: 'martes', horarios: [], vacio },
      { dia: 'miércoles', horarios: ['16:00 a 23:00'], vacio: undefined },
      { dia: 'jueves', horarios: [], vacio },
      { dia: 'viernes', horarios: [], vacio },
      { dia: 'sábado', horarios: ['08:00 a 22:00'], vacio: undefined },
      { dia: 'domingo', horarios: [], vacio },
    ]);
    // AG-14: el id no se muestra
    expect(pagina.textContent).not.toContain('h1');
  });

  it('CA1, AG-09: un escenario sin horarios muestra la semana con INF-HOR-02 en cada día', () => {
    cargar([]);

    expect(dias().map((d) => d.vacio)).toEqual(Array(7).fill(mensajes.texto('INF-HOR-02')));
  });

  it('CA7: un día con dos horarios muestra los dos, en el orden en que llegan', () => {
    cargar([HORARIOS[1], HORARIOS[0]]);

    expect(dias()[0].horarios).toEqual(['14:00 a 23:00', '06:00 a 12:00']);
  });

  it('al abrir, un error de la lista se muestra tal como llega, sin la lista ni el formulario', () => {
    backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
    fallar(URL_HORARIOS, 403, 'ERR-HOR-02', 'No tiene permiso para gestionar los horarios de este escenario.');
    harness.detectChanges();

    expect(texto(pagina.querySelector('.aviso'))).toBe(
      'No tiene permiso para gestionar los horarios de este escenario.',
    );
    sinListaNiFormulario();
  });

  it('CA3: si el escenario no existe, manda el mensaje de la lista (ERR-HOR-01) sobre el del encabezado', () => {
    fallar(URL_ESCENARIO, 404, 'ERR-ESC-06', 'El escenario no existe.');
    fallar(URL_HORARIOS, 404, 'ERR-HOR-01', 'El escenario al que quiere definir el horario no existe.');
    harness.detectChanges();

    expect(texto(pagina.querySelector('.aviso'))).toBe('El escenario al que quiere definir el horario no existe.');
    sinListaNiFormulario();
  });

  it('al abrir, si solo falla el encabezado, muestra su mensaje sin la lista ni el formulario', () => {
    fallar(URL_ESCENARIO, 403, 'ERR-ESC-07', 'No tiene permiso para modificar este escenario.');
    backend.expectOne(URL_HORARIOS).flush(HORARIOS);
    harness.detectChanges();

    expect(texto(pagina.querySelector('.aviso'))).toBe('No tiene permiso para modificar este escenario.');
    sinListaNiFormulario();
  });

  it('AG-10: al abrir, sin RespuestaError muestra ERR-GEN-07', () => {
    backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
    backend.expectOne(URL_HORARIOS).flush(null, { status: 500, statusText: 'Error' });
    harness.detectChanges();

    expect(texto(pagina.querySelector('.aviso'))).toBe(mensajes.texto('ERR-GEN-07'));
    sinListaNiFormulario();
  });

  it('el enlace «Mis escenarios» lleva a /mis-escenarios', () => {
    cargar();

    expect(pagina.querySelector('a.volver')?.getAttribute('href')).toBe('/mis-escenarios');
  });
});
