import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { environment } from '../../../environments/environment';

/** La ubicación del escenario: el punto marcado en el mapa (D14). */
export interface Punto {
  latitud: number;
  longitud: number;
}

/**
 * Mapa de Leaflet con OpenStreetMap (D31) para marcar el punto del escenario (HU5; HU8 lo reutiliza).
 * Al tocarlo entrega el punto con `marcar`, y dibuja el que le pasa el formulario en `punto`: el
 * formulario es el que lo guarda, así que si se limpia, el punto desaparece del mapa (AG-04).
 * No revisa el rango de las coordenadas: eso lo decide el backend (política 3, ERR-ESC-03).
 * La ficha del escenario (HU19) lo usa con `soloLectura` para mostrar dónde queda.
 */
@Component({
  selector: 'app-mapa-ubicacion',
  template: '<div #lienzo class="lienzo"></div>',
  styleUrl: './mapa-ubicacion.scss',
})
export class MapaUbicacion {
  /** El punto que ya está marcado, o null si no hay. */
  readonly punto = input<Punto | null>(null);
  /**
   * P11 de HU19: la ficha del escenario solo muestra dónde queda. El mapa no escucha los toques y se
   * centra en el punto. Falsa por defecto, así el formulario de HU5 no cambia.
   */
  readonly soloLectura = input(false);
  /** El punto que se acaba de tocar. */
  readonly marcar = output<Punto>();

  private readonly lienzo = viewChild.required<ElementRef<HTMLElement>>('lienzo');
  private mapa?: L.Map;
  private marcador?: L.CircleMarker;

  constructor() {
    // Leaflet necesita el elemento ya dibujado en la página
    afterNextRender(() => this.crearMapa());
    inject(DestroyRef).onDestroy(() => this.mapa?.remove());
    // Cada vez que cambia el punto del formulario (o cuando el mapa ya existe), se redibuja
    effect(() => this.dibujar(this.punto()));
  }

  private crearMapa(): void {
    const { urlTeselas, credito, centro } = environment.mapas;
    this.mapa = L.map(this.lienzo().nativeElement).setView(
      [centro.latitud, centro.longitud],
      centro.acercamiento,
    );
    L.tileLayer(urlTeselas, { attribution: credito }).addTo(this.mapa);
    if (!this.soloLectura()) {
      this.escucharToques(this.mapa);
    }
    this.dibujar(this.punto());
  }

  private escucharToques(mapa: L.Map): void {
    mapa.on('click', (evento: L.LeafletMouseEvent) => {
      // CA5: al desplazarse, el mapa repite el mundo y puede dar longitudes como 284.6; wrap() las
      // devuelve al rango de -180 a 180 sin cambiar el punto. Solo se usa si hace falta, porque su
      // cálculo cambia los últimos decimales (-75.33 quedaría -75.32999999999998)
      const tocado = evento.latlng;
      const { lat, lng } = Math.abs(tocado.lng) <= 180 ? tocado : tocado.wrap();
      this.marcar.emit({ latitud: lat, longitud: lng });
    });
  }

  private dibujar(punto: Punto | null): void {
    if (!this.mapa) {
      return;
    }
    if (!punto) {
      this.marcador?.remove();
      this.marcador = undefined;
      return;
    }
    const posicion = L.latLng(punto.latitud, punto.longitud);
    if (this.marcador) {
      this.marcador.setLatLng(posicion);
    } else {
      // Un círculo y no el marcador con imagen de Leaflet: no necesita copiar sus imágenes a la aplicación
      this.marcador = L.circleMarker(posicion, {
        radius: 9,
        weight: 3,
        fillOpacity: 0.9,
        className: 'punto',
      }).addTo(this.mapa);
    }
    // P11 de HU19: en solo lectura, el mapa muestra el escenario de cerca. Al marcar (HU5) no se mueve
    if (this.soloLectura()) {
      this.mapa.setView(posicion, environment.mapas.acercamientoEscenario);
    }
  }
}
