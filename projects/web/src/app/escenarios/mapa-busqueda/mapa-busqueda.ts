import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { environment } from '../../../environments/environment';
import { CanchaEncontrada } from '../busqueda-canchas.service';
import { Punto } from '../mapa-ubicacion/mapa-ubicacion';

/**
 * Mapa de Leaflet con OpenStreetMap (D31) de la búsqueda de canchas (HU18, P9): el punto del
 * jugador, el círculo del radio aplicado y un marcador por escenario con su nombre. Solo muestra
 * lo que respondió el backend: no filtra ni mide distancias (RT-01).
 */
@Component({
  selector: 'app-mapa-busqueda',
  template: '<div #lienzo class="lienzo"></div>',
  styleUrl: './mapa-busqueda.scss',
})
export class MapaBusqueda {
  /** El punto del jugador, o null si no dio el permiso (CA2). */
  readonly jugador = input<Punto | null>(null);
  /** El radio que aplicó el backend; null sin ubicación (CA2). */
  readonly radioKm = input<number | null>(null);
  readonly resultados = input<CanchaEncontrada[]>([]);

  private readonly lienzo = viewChild.required<ElementRef<HTMLElement>>('lienzo');
  private mapa?: L.Map;
  /** Todo lo que se dibuja, para borrarlo junto en cada búsqueda. */
  private readonly capas = L.layerGroup();

  constructor() {
    // Leaflet necesita el elemento ya dibujado en la página
    afterNextRender(() => this.crearMapa());
    inject(DestroyRef).onDestroy(() => this.mapa?.remove());
    effect(() => this.dibujar(this.jugador(), this.radioKm(), this.resultados()));
  }

  private crearMapa(): void {
    const { urlTeselas, credito, centro } = environment.mapas;
    this.mapa = L.map(this.lienzo().nativeElement).setView(
      [centro.latitud, centro.longitud],
      centro.acercamiento,
    );
    L.tileLayer(urlTeselas, { attribution: credito }).addTo(this.mapa);
    this.capas.addTo(this.mapa);
    this.dibujar(this.jugador(), this.radioKm(), this.resultados());
  }

  private dibujar(jugador: Punto | null, radioKm: number | null, resultados: CanchaEncontrada[]) {
    if (!this.mapa) {
      return;
    }
    this.capas.clearLayers();
    const puntos: L.LatLng[] = [];

    // Un marcador por escenario, aunque tenga varias canchas en la lista
    const escenarios = new Map(resultados.map((cancha) => [cancha.escenarioId, cancha]));
    for (const escenario of escenarios.values()) {
      const posicion = L.latLng(escenario.latitud, escenario.longitud);
      puntos.push(posicion);
      // Círculos y no el marcador con imagen de Leaflet, como en MapaUbicacion
      L.circleMarker(posicion, { radius: 8, weight: 2, fillOpacity: 0.9, className: 'escenario' })
        .bindTooltip(this.etiqueta(escenario.nombreEscenario), {
          permanent: true,
          direction: 'top',
          className: 'nombre-escenario',
        })
        .addTo(this.capas);
    }

    if (jugador) {
      const posicion = L.latLng(jugador.latitud, jugador.longitud);
      puntos.push(posicion);
      if (radioKm !== null) {
        const circulo = L.circle(posicion, {
          radius: radioKm * 1000,
          weight: 1,
          className: 'radio',
        });
        circulo.addTo(this.capas);
        puntos.push(...this.esquinas(circulo));
      }
      L.circleMarker(posicion, {
        radius: 7,
        weight: 3,
        fillOpacity: 1,
        className: 'jugador',
      }).addTo(this.capas);
    }

    if (puntos.length) {
      this.mapa.fitBounds(L.latLngBounds(puntos), { padding: [24, 24], maxZoom: 15 });
    }
  }

  /**
   * El nombre como texto y no como HTML: Leaflet pondría un texto suelto con innerHTML, y el
   * nombre lo escribe el administrador del escenario.
   */
  private etiqueta(nombre: string): HTMLElement {
    const etiqueta = document.createElement('span');
    etiqueta.textContent = nombre;
    return etiqueta;
  }

  /** Para que el círculo completo quepa en el mapa. Sin mapa en la página, getBounds no se puede calcular. */
  private esquinas(circulo: L.Circle): L.LatLng[] {
    const limites = L.latLng(circulo.getLatLng()).toBounds(circulo.getRadius() * 2);
    return [limites.getSouthWest(), limites.getNorthEast()];
  }
}
