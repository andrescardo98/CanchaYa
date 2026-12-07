import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSelectHarness } from '@angular/material/select/testing';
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

  describe('formulario «Nuevo horario»', () => {
    beforeEach(() => cargar());

    type Campo = 'diaSemana' | 'horaInicio' | 'horaFin';

    function selector(campo: Campo) {
      return TestbedHarnessEnvironment.loader(harness.fixture).getHarness(
        MatSelectHarness.with({ selector: `[formcontrolname="${campo}"]` }),
      );
    }

    /** Elige una opción por su texto y sale de la lista (AG-02). */
    async function elegir(campo: Campo, opcion: string) {
      const lista = await selector(campo);
      await lista.open();
      await lista.clickOptions({ text: opcion });
      await lista.blur();
      harness.detectChanges();
    }

    async function opciones(campo: Campo): Promise<string[]> {
      const lista = await selector(campo);
      await lista.open();
      const textos = await Promise.all((await lista.getOptions()).map((o) => o.getText()));
      await lista.close();
      return textos;
    }

    function error(campo: Campo): string | undefined {
      return texto(
        pagina.querySelector(`[formcontrolname="${campo}"]`)!.closest('mat-form-field')!.querySelector('mat-error'),
      );
    }

    function agregar() {
      pagina.querySelector<HTMLButtonElement>('form button[type="submit"]')!.click();
      harness.detectChanges();
    }

    it('los tres campos empiezan vacíos y sin errores', () => {
      expect(error('diaSemana')).toBeUndefined();
      expect(error('horaInicio')).toBeUndefined();
      expect(error('horaFin')).toBeUndefined();
    });

    it('CA2: con el formulario vacío no envía nada y muestra ERR-GEN-01 en los tres campos a la vez', () => {
      agregar();

      expect(error('diaSemana')).toBe(mensajes.obligatorio('diaSemana'));
      expect(error('horaInicio')).toBe(mensajes.obligatorio('horaInicio'));
      expect(error('horaFin')).toBe(mensajes.obligatorio('horaFin'));
      backend.expectNone((p) => p.method === 'POST');
    });

    it('CA2: al salir del día sin elegir uno muestra ERR-GEN-01', async () => {
      const dia = await selector('diaSemana');
      await dia.focus();
      await dia.blur();
      harness.detectChanges();

      expect(error('diaSemana')).toBe(mensajes.obligatorio('diaSemana'));
    });

    it('el día se elige de lunes a domingo, con los nombres del catálogo', async () => {
      expect(await opciones('diaSemana')).toEqual([
        'lunes',
        'martes',
        'miércoles',
        'jueves',
        'viernes',
        'sábado',
        'domingo',
      ]);
    });

    it('CA8 (P3): solo se ofrecen horas en punto; inicio de 00:00 a 22:00 y fin de 01:00 a 23:00', async () => {
      const hora = (h: number) => `${String(h).padStart(2, '0')}:00`;
      expect(await opciones('horaInicio')).toEqual(Array.from({ length: 23 }, (_, h) => hora(h)));
      expect(await opciones('horaFin')).toEqual(Array.from({ length: 23 }, (_, h) => hora(h + 1)));
    });

    it('CA5: una hora de fin igual o anterior a la de inicio muestra ERR-HOR-03 al salir del campo y no se envía', async () => {
      await elegir('diaSemana', 'lunes');
      await elegir('horaInicio', '10:00');
      await elegir('horaFin', '09:00');
      expect(error('horaFin')).toBe(mensajes.texto('ERR-HOR-03'));

      await elegir('horaFin', '10:00');
      expect(error('horaFin')).toBe(mensajes.texto('ERR-HOR-03'));

      agregar();
      backend.expectNone((p) => p.method === 'POST');
    });

    it('CA5: el error se quita al cambiar la hora de inicio, y vuelve si la de inicio pasa a la de fin', async () => {
      await elegir('horaInicio', '10:00');
      await elegir('horaFin', '09:00');
      expect(error('horaFin')).toBe(mensajes.texto('ERR-HOR-03'));

      await elegir('horaInicio', '08:00');
      expect(error('horaFin')).toBeUndefined();

      await elegir('horaInicio', '12:00');
      expect(error('horaFin')).toBe(mensajes.texto('ERR-HOR-03'));
    });

    it('CA1: un horario correcto no muestra errores', async () => {
      await elegir('diaSemana', 'martes');
      await elegir('horaInicio', '16:00');
      await elegir('horaFin', '23:00');

      expect(error('diaSemana')).toBeUndefined();
      expect(error('horaInicio')).toBeUndefined();
      expect(error('horaFin')).toBeUndefined();
    });

    describe('al agregar', () => {
      const definido = 'El horario de atención se definió correctamente.';
      const MARTES: Horario = { id: 'h9', diaSemana: 'MARTES', horaInicio: '16:00', horaFin: '23:00' };

      async function llenar(dia = 'martes', inicio = '16:00', fin = '23:00') {
        await elegir('diaSemana', dia);
        await elegir('horaInicio', inicio);
        await elegir('horaFin', fin);
      }

      function envio() {
        return backend.expectOne((p) => p.method === 'POST' && p.url === URL_HORARIOS);
      }

      function responderError(status: number, errores: { codigo: string; campo?: string; mensaje: string }[]) {
        envio().flush({ errores }, { status, statusText: 'Error' });
        harness.detectChanges();
      }

      async function valores(): Promise<string[]> {
        return Promise.all((['diaSemana', 'horaInicio', 'horaFin'] as Campo[]).map(async (c) => (await selector(c)).getValueText()));
      }

      it('CA1: envía el día y las horas, muestra EXI-HOR-01, limpia el formulario y vuelve a pedir la lista', async () => {
        await llenar();
        agregar();

        const peticion = envio();
        expect(peticion.request.body).toEqual({ diaSemana: 'MARTES', horaInicio: '16:00', horaFin: '23:00' });
        peticion.flush(
          { codigo: 'EXI-HOR-01', mensaje: definido, horario: MARTES },
          { status: 201, statusText: 'Created' },
        );
        backend.expectOne((p) => p.method === 'GET' && p.url === URL_HORARIOS).flush([...HORARIOS, MARTES]);
        harness.detectChanges();

        expect(texto(pagina.querySelector('.exito'))).toBe(definido);
        expect(dias()[1].horarios).toEqual(['16:00 a 23:00']);
        // AG-04: el formulario queda limpio y sin errores
        expect(await valores()).toEqual(['Seleccione…', '--:--', '--:--']);
        expect(error('diaSemana')).toBeUndefined();
        expect(error('horaFin')).toBeUndefined();
      });

      it('CA7: un segundo horario del mismo día queda junto al primero después de recargar la lista', async () => {
        await llenar('lunes', '14:00', '23:00');
        agregar();

        envio().flush(
          { codigo: 'EXI-HOR-01', mensaje: definido, horario: HORARIOS[1] },
          { status: 201, statusText: 'Created' },
        );
        backend.expectOne((p) => p.method === 'GET' && p.url === URL_HORARIOS).flush(HORARIOS);
        harness.detectChanges();

        expect(dias()[0].horarios).toEqual(['06:00 a 12:00', '14:00 a 23:00']);
      });

      it('mientras espera la respuesta, el botón queda deshabilitado', async () => {
        await llenar();
        agregar();

        expect(pagina.querySelector<HTMLButtonElement>('form button[type="submit"]')!.disabled).toBe(true);
        envio().flush({ codigo: 'EXI-HOR-01', mensaje: definido, horario: MARTES }, { status: 201, statusText: 'Created' });
        backend.expectOne((p) => p.method === 'GET' && p.url === URL_HORARIOS).flush([MARTES]);
        harness.detectChanges();
        expect(pagina.querySelector<HTMLButtonElement>('form button[type="submit"]')!.disabled).toBe(false);
      });

      it('CA2: muestra junto a su campo los errores del backend', async () => {
        await llenar();
        agregar();
        responderError(400, [
          { codigo: 'ERR-GEN-02', campo: 'diaSemana', mensaje: 'texto del día' },
          { codigo: 'ERR-GEN-02', campo: 'horaInicio', mensaje: 'texto de la hora' },
        ]);

        expect(error('diaSemana')).toBe('texto del día');
        expect(error('horaInicio')).toBe('texto de la hora');
        expect(pagina.querySelector('.nuevo-horario .aviso')).toBeNull();
      });

      it('CA5: si el backend responde ERR-HOR-03, su mensaje va junto a la hora de fin', async () => {
        await llenar();
        agregar();
        responderError(422, [{ codigo: 'ERR-HOR-03', mensaje: mensajes.texto('ERR-HOR-03') }]);

        expect(error('horaFin')).toBe(mensajes.texto('ERR-HOR-03'));
      });

      it('CA3, CA4: ERR-HOR-01 y ERR-HOR-02 van en el aviso tal como llegan y se conservan los datos', async () => {
        for (const [status, codigo] of [
          [404, 'ERR-HOR-01'],
          [403, 'ERR-HOR-02'],
        ] as const) {
          await llenar();
          agregar();
          responderError(status, [{ codigo, mensaje: mensajes.texto(codigo) }]);

          expect(texto(pagina.querySelector('.nuevo-horario .aviso')), codigo).toBe(mensajes.texto(codigo));
          expect(await valores()).toEqual(['martes', '16:00', '23:00']);
        }
      });

      it('CA6: ERR-HOR-04 va en el aviso con el día y se conservan los datos', async () => {
        const cruce = 'El horario se cruza con otro horario ya definido para el lunes.';
        await llenar('lunes', '10:00', '13:00');
        agregar();
        responderError(422, [{ codigo: 'ERR-HOR-04', mensaje: cruce }]);

        expect(texto(pagina.querySelector('.nuevo-horario .aviso'))).toBe(cruce);
        expect(await valores()).toEqual(['lunes', '10:00', '13:00']);
        expect(pagina.querySelector('.exito')).toBeNull();
      });

      it('CA8: si aun así llega ERR-HOR-13, va en el aviso', async () => {
        await llenar();
        agregar();
        responderError(422, [{ codigo: 'ERR-HOR-13', mensaje: mensajes.texto('ERR-HOR-13') }]);

        expect(texto(pagina.querySelector('.nuevo-horario .aviso'))).toBe(mensajes.texto('ERR-HOR-13'));
      });

      it('AG-10: sin RespuestaError muestra ERR-GEN-07 y se conservan los datos', async () => {
        await llenar();
        agregar();
        envio().flush(null, { status: 0, statusText: 'Unknown Error' });
        harness.detectChanges();

        expect(texto(pagina.querySelector('.nuevo-horario .aviso'))).toBe(mensajes.texto('ERR-GEN-07'));
        expect(await valores()).toEqual(['martes', '16:00', '23:00']);
      });

      it('AG-10: si falla la recarga de la lista, su error va en el aviso', async () => {
        await llenar();
        agregar();
        envio().flush({ codigo: 'EXI-HOR-01', mensaje: definido, horario: MARTES }, { status: 201, statusText: 'Created' });
        backend
          .expectOne((p) => p.method === 'GET' && p.url === URL_HORARIOS)
          .flush(null, { status: 500, statusText: 'Error' });
        harness.detectChanges();

        expect(texto(pagina.querySelector('.nuevo-horario .aviso'))).toBe(mensajes.texto('ERR-GEN-07'));
      });
    });
  });
});
