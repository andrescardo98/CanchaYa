import { Injectable } from '@angular/core';
import { Observable, of, timeout, catchError } from 'rxjs';
import { Punto } from './mapa-ubicacion/mapa-ubicacion';

/**
 * Cuánto se espera a que el jugador responda el permiso de ubicación. Algunos navegadores no
 * cuentan el `timeout` de la geolocalización mientras el permiso está sin responder, así que sin
 * este límite la búsqueda nunca empezaría. Es un detalle técnico, no un parámetro del catálogo.
 */
export const ESPERA_UBICACION_MS = 10_000;

/**
 * La ubicación del jugador, que entrega el navegador con su permiso (restricción de diseño de
 * HU18). Va aparte para reemplazarla en las pruebas, como un @Bean que se cambia por un doble.
 */
@Injectable({ providedIn: 'root' })
export class UbicacionJugadorService {
  /** El punto del jugador, o null si lo niega, el navegador no lo tiene o no responde (CA2). */
  ubicacion(): Observable<Punto | null> {
    if (!('geolocation' in navigator)) {
      return of(null);
    }
    return new Observable<Punto | null>((suscriptor) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          suscriptor.next({ latitud: coords.latitude, longitud: coords.longitude });
          suscriptor.complete();
        },
        () => {
          suscriptor.next(null);
          suscriptor.complete();
        },
      );
    }).pipe(
      timeout(ESPERA_UBICACION_MS),
      catchError(() => of(null)),
    );
  }
}
