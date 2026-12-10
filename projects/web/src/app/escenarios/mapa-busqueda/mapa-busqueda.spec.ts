import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { environment } from '../../../environments/environment';
import { CanchaEncontrada } from '../busqueda-canchas.service';
import { Punto } from '../mapa-ubicacion/mapa-ubicacion';
import { MapaBusqueda } from './mapa-busqueda';

const CANCHA_1: CanchaEncontrada = {
  escenarioId: 'e1',
  nombreEscenario: 'Sintéticas San Antonio',
  latitud: 6.155,
  longitud: -75.374,
  canchaId: 'c1',
  nombreCancha: 'Cancha 1',
  tipoCancha: 'Fútbol 5',
  precioHora: 80000,
  distanciaKm: 1.2,
  calificacionPromedio: null,
};
// Otra cancha del mismo escenario: no agrega un marcador
const CANCHA_2: CanchaEncontrada = { ...CANCHA_1, canchaId: 'c2', nombreCancha: 'Cancha 2' };
const CANCHA_A: CanchaEncontrada = {
  ...CANCHA_1,
  escenarioId: 'e2',
  nombreEscenario: 'Complejo <b>Llanogrande</b>',
  latitud: 6.13,
  longitud: -75.41,
  canchaId: 'c3',
};

// Un padre como la pantalla de búsqueda: le pasa lo que respondió el backend
@Component({
  imports: [MapaBusqueda],
  template: `<app-mapa-busqueda
    [jugador]="jugador()"
    [radioKm]="radioKm()"
    [resultados]="resultados()"
  />`,
})
class Padre {
  readonly jugador = signal<Punto | null>(null);
  readonly radioKm = signal<number | null>(null);
  readonly resultados = signal<CanchaEncontrada[]>([]);
}

// Leaflet corre de verdad en jsdom, como en MapaUbicacion; se revisan las capas que dibuja
describe('MapaBusqueda', () => {
  let fixture: ComponentFixture<Padre>;
  let padre: Padre;
  let mapa: L.Map;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Padre);
    padre = fixture.componentInstance;
    await fixture.whenStable();
    const componente = fixture.debugElement.children[0].componentInstance as MapaBusqueda;
    mapa = componente['mapa']!;
  });

  function capas<T extends L.Layer>(tipo: new (...args: never[]) => T, clase: string): T[] {
    const encontradas: T[] = [];
    mapa.eachLayer((capa) => {
      if (capa instanceof tipo && (capa.options as L.PathOptions).className === clase) {
        encontradas.push(capa);
      }
    });
    return encontradas;
  }

  it('D31: sin resultados abre en el centro de la configuración, con el crédito de OpenStreetMap', () => {
    const { latitud, longitud } = environment.mapas.centro;
    expect(mapa.getCenter().lat).toBeCloseTo(latitud);
    expect(mapa.getCenter().lng).toBeCloseTo(longitud);
    expect(
      fixture.nativeElement.querySelector('.leaflet-control-attribution').textContent,
    ).toContain('OpenStreetMap');
  });

  it('CA1: dibuja un marcador por escenario y el círculo del radio', async () => {
    padre.jugador.set({ latitud: 6.15, longitud: -75.37 });
    padre.radioKm.set(5);
    padre.resultados.set([CANCHA_1, CANCHA_2, CANCHA_A]);
    await fixture.whenStable();

    const escenarios = capas(L.CircleMarker, 'escenario');
    expect(escenarios.map((m) => m.getLatLng())).toEqual([
      L.latLng(6.155, -75.374),
      L.latLng(6.13, -75.41),
    ]);
    expect(capas(L.CircleMarker, 'jugador').map((m) => m.getLatLng())).toEqual([
      L.latLng(6.15, -75.37),
    ]);
    const [radio] = capas(L.Circle, 'radio');
    expect(radio.getLatLng()).toEqual(L.latLng(6.15, -75.37));
    expect(radio.getRadius()).toBe(5000);
  });

  it('CA1: el nombre del escenario va como texto, sin interpretar HTML', async () => {
    padre.resultados.set([CANCHA_A]);
    await fixture.whenStable();

    const contenido = capas(L.CircleMarker, 'escenario')[0]
      .getTooltip()
      ?.getContent() as HTMLElement;
    expect(contenido.textContent).toBe('Complejo <b>Llanogrande</b>');
    expect(contenido.querySelector('b')).toBeNull();
  });

  it('CA2: sin la ubicación del jugador no hay punto ni círculo, solo los escenarios', async () => {
    padre.resultados.set([CANCHA_1]);
    await fixture.whenStable();

    expect(capas(L.CircleMarker, 'escenario')).toHaveLength(1);
    expect(capas(L.CircleMarker, 'jugador')).toHaveLength(0);
    expect(capas(L.Circle, 'radio')).toHaveLength(0);
  });

  it('una búsqueda nueva reemplaza los marcadores de la anterior', async () => {
    padre.resultados.set([CANCHA_1, CANCHA_A]);
    await fixture.whenStable();
    padre.resultados.set([CANCHA_A]);
    await fixture.whenStable();

    expect(capas(L.CircleMarker, 'escenario').map((m) => m.getLatLng())).toEqual([
      L.latLng(6.13, -75.41),
    ]);
  });
});
