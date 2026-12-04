import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { environment } from '../../../environments/environment';
import { MapaUbicacion, Punto } from './mapa-ubicacion';

// Un padre como el formulario: guarda el punto que entrega el mapa y se lo devuelve
@Component({
  imports: [MapaUbicacion],
  template: `<app-mapa-ubicacion
    [punto]="punto()"
    (marcar)="marcados.push($event); punto.set($event)"
  />`,
})
class Padre {
  readonly punto = signal<Punto | null>(null);
  readonly marcados: Punto[] = [];
}

// Leaflet corre de verdad en jsdom; el toque se simula con el evento «click» del mapa,
// que es el que Leaflet dispara con la latitud y la longitud del punto tocado
describe('MapaUbicacion', () => {
  let fixture: ComponentFixture<Padre>;
  let padre: Padre;
  let mapa: L.Map;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Padre);
    padre = fixture.componentInstance;
    await fixture.whenStable();
    const componente = fixture.debugElement.children[0].componentInstance as MapaUbicacion;
    mapa = componente['mapa']!;
  });

  function marcador(): L.CircleMarker | undefined {
    let encontrado: L.CircleMarker | undefined;
    mapa.eachLayer((capa) => {
      if (capa instanceof L.CircleMarker) {
        encontrado = capa;
      }
    });
    return encontrado;
  }

  it('P2: abre en el centro y con el acercamiento de la configuración, con el crédito de OpenStreetMap (D31)', () => {
    const { latitud, longitud, acercamiento } = environment.mapas.centro;
    expect(mapa.getCenter().lat).toBeCloseTo(latitud);
    expect(mapa.getCenter().lng).toBeCloseTo(longitud);
    expect(mapa.getZoom()).toBe(acercamiento);
    expect(
      fixture.nativeElement.querySelector('.leaflet-control-attribution').textContent,
    ).toContain('OpenStreetMap');
  });

  it('CA1: tocar el mapa entrega la latitud y la longitud del punto y lo marca', async () => {
    mapa.fire('click', { latlng: L.latLng(6.153421, -75.374512) });
    await fixture.whenStable();

    expect(padre.marcados).toEqual([{ latitud: 6.153421, longitud: -75.374512 }]);
    expect(marcador()?.getLatLng()).toEqual(L.latLng(6.153421, -75.374512));
  });

  it('CA1: si se toca otra vez, el punto se mueve (un solo punto)', async () => {
    mapa.fire('click', { latlng: L.latLng(6.15, -75.37) });
    mapa.fire('click', { latlng: L.latLng(6.17, -75.33) });
    await fixture.whenStable();

    let puntos = 0;
    mapa.eachLayer((capa) => {
      if (capa instanceof L.CircleMarker) {
        puntos++;
      }
    });
    expect(puntos).toBe(1);
    expect(marcador()?.getLatLng()).toEqual(L.latLng(6.17, -75.33));
  });

  it('CA5: un punto del mundo repetido del mapa se entrega con la longitud entre -180 y 180', async () => {
    mapa.fire('click', { latlng: L.latLng(6.15, -75.37 + 360) });
    await fixture.whenStable();

    expect(padre.marcados[0].latitud).toBeCloseTo(6.15);
    expect(padre.marcados[0].longitud).toBeCloseTo(-75.37);
  });

  it('CA1 (AG-04): cuando el formulario se limpia, el punto desaparece del mapa', async () => {
    mapa.fire('click', { latlng: L.latLng(6.15, -75.37) });
    await fixture.whenStable();
    padre.punto.set(null);
    await fixture.whenStable();

    expect(marcador()).toBeUndefined();
  });
});
