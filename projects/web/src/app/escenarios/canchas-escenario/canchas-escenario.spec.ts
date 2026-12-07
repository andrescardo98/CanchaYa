import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeEsCo from '@angular/common/locales/es-CO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { MensajesService } from '../../core/mensajes.service';
import { Cancha, TipoCancha } from '../canchas.service';
import { CanchasEscenario } from './canchas-escenario';

const ESCENARIO_ID = '6f1c2a34-0000-4000-8000-000000000001';
const URL_ESCENARIO = `${environment.apiUrl}/escenarios/${ESCENARIO_ID}`;
const URL_CANCHAS = `${URL_ESCENARIO}/canchas`;
const URL_TIPOS = `${environment.apiUrl}/tipos-cancha`;
const ESPACIO_FIJO = String.fromCharCode(0xa0);

const TIPOS: TipoCancha[] = [
  { id: 't5', codigo: 'F5', nombre: 'Fútbol 5', capacidadJugadores: 10 },
  { id: 't7', codigo: 'F7', nombre: 'Fútbol 7', capacidadJugadores: 14 },
];

const CANCHAS: Cancha[] = [
  { id: 'c1', nombre: 'Cancha 1', tipoCanchaId: 't5', precioHora: 80000, estado: 'DISPONIBLE' },
  { id: 'c3', nombre: 'Cancha 3', tipoCanchaId: 't7', precioHora: 120000, estado: 'DISPONIBLE' },
  { id: 'c4', nombre: 'Cancha 4', tipoCanchaId: 't5', precioHora: 75000, estado: 'INACTIVA' },
];

const ESCENARIO = { id: ESCENARIO_ID, nombre: 'Sintéticas San Antonio', estado: 'ACTIVO' };

// El backend (CanchaController y EscenarioController) lo reemplaza HttpTestingController. La ruta se
// declara aquí sin el sesionGuard de /mis-escenarios: eso lo revisa app.routes.spec.ts.
describe('CanchasEscenario', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let pagina: HTMLElement;

  beforeEach(async () => {
    registerLocaleData(localeEsCo);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mis-escenarios/:escenarioId/canchas', component: CanchasEscenario },
          { path: 'mis-escenarios', children: [] },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LOCALE_ID, useValue: 'es-CO' },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/mis-escenarios/${ESCENARIO_ID}/canchas`);
    pagina = harness.routeNativeElement!;
  });

  afterEach(() => backend.verify());

  /** Responde las tres consultas que hace la pantalla al abrir. */
  function cargar(canchas: Cancha[] = CANCHAS) {
    backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
    backend.expectOne(URL_CANCHAS).flush(canchas);
    backend.expectOne(URL_TIPOS).flush(TIPOS);
    harness.detectChanges();
  }

  /** Si una consulta falla, forkJoin cancela las que siguen pendientes: no se esperan datos que no se van a mostrar. */
  function canceladas(...urls: string[]) {
    for (const url of urls) {
      expect(backend.expectOne(url).cancelled, url).toBe(true);
    }
  }

  function texto(selector: string): string | undefined {
    return pagina.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function filas(): string[][] {
    return [...pagina.querySelectorAll('tr[mat-row]')].map((fila) =>
      [...fila.querySelectorAll('td')].map((celda) => celda.textContent!.trim()),
    );
  }

  it('P2: muestra el nombre y el estado del escenario en el encabezado', () => {
    cargar();

    expect(texto('.escenario__nombre')).toBe('Sintéticas San Antonio');
    expect(texto('.escenario .etiqueta')).toBe(mensajes.estado('ACTIVO'));
  });

  it('CA1: muestra la lista con el nombre, el tipo, el precio en pesos y el estado, sin el id', () => {
    cargar();

    expect(texto('.lista h2')).toBe('3 canchas');
    expect(filas()).toEqual([
      ['Cancha 1', 'Fútbol 5', `$${ESPACIO_FIJO}80.000`, 'Disponible'],
      ['Cancha 3', 'Fútbol 7', `$${ESPACIO_FIJO}120.000`, 'Disponible'],
      ['Cancha 4', 'Fútbol 5', `$${ESPACIO_FIJO}75.000`, 'Inactiva'],
    ]);
    // AG-14: el id no se muestra
    expect(pagina.textContent).not.toContain('c1');
  });

  it('CA1: con una sola cancha el título va en singular', () => {
    cargar([CANCHAS[0]]);
    expect(texto('.lista h2')).toBe('1 cancha');
  });

  it('CA1: sin canchas el título dice «0 canchas»', () => {
    cargar([]);
    expect(texto('.lista h2')).toBe('0 canchas');
    expect(filas()).toEqual([]);
  });

  it('el enlace «Mis escenarios» lleva a /mis-escenarios (P1)', () => {
    cargar();
    expect(pagina.querySelector('a.volver')?.getAttribute('href')).toBe('/mis-escenarios');
  });

  it('CA3 (P2): si el escenario no existe muestra ERR-ESC-06 tal como llega, sin lista ni formulario', () => {
    const noExiste = 'El escenario no existe.';
    backend
      .expectOne(URL_ESCENARIO)
      .flush({ errores: [{ codigo: 'ERR-ESC-06', mensaje: noExiste }] }, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    canceladas(URL_CANCHAS, URL_TIPOS);

    expect(texto('.aviso')).toBe(noExiste);
    expect(pagina.querySelector('.lista')).toBeNull();
    expect(pagina.querySelector('form')).toBeNull();
  });

  it('CA4: si no es el propietario muestra ERR-CAN-02 tal como llega, sin lista ni formulario', () => {
    const sinPermiso = 'No tiene permiso para gestionar las canchas de este escenario.';
    backend.expectOne(URL_ESCENARIO).flush(ESCENARIO);
    backend
      .expectOne(URL_CANCHAS)
      .flush({ errores: [{ codigo: 'ERR-CAN-02', mensaje: sinPermiso }] }, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    canceladas(URL_TIPOS);

    expect(texto('.aviso')).toBe(sinPermiso);
    expect(pagina.querySelector('.lista')).toBeNull();
  });

  it('AG-10: si falla sin un error del backend muestra ERR-GEN-07', () => {
    backend.expectOne(URL_ESCENARIO).error(new ProgressEvent('error'));
    harness.detectChanges();
    canceladas(URL_CANCHAS, URL_TIPOS);

    expect(texto('.aviso')).toBe(mensajes.texto('ERR-GEN-07'));
  });
});
