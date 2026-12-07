import { Observable, catchError, map, of } from 'rxjs';

// Ayudantes para las pantallas que hacen varias consultas a la vez al abrir (HU6, HU7).

/** La respuesta de una consulta: su valor o su error. */
export type Resultado<T> = { valor: T } | { error: unknown };

/**
 * Convierte el error de la consulta en un valor. Así forkJoin espera todas las respuestas aunque
 * alguna falle, y la pantalla elige qué error mostrar sin depender de cuál llegó primero.
 */
export function resultado<T>(consulta: Observable<T>): Observable<Resultado<T>> {
  return consulta.pipe(
    map((valor): Resultado<T> => ({ valor })),
    catchError((error: unknown) => of<Resultado<T>>({ error })),
  );
}
