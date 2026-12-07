import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

/** El enum EstadoCancha de escenarios.domain en el backend. */
export type EstadoCancha = 'DISPONIBLE' | 'INACTIVA';

/** RespuestaCancha de CanchaController: una fila de la lista (CA1). El id no se muestra (AG-14). */
export interface Cancha {
  id: string;
  nombre: string;
  tipoCanchaId: string;
  precioHora: number;
  estado: EstadoCancha;
}

/** RespuestaTipoCancha de CanchaController: una opción del catálogo (CA10). */
export interface TipoCancha {
  id: string;
  codigo: string;
  nombre: string;
  capacidadJugadores: number;
}

/** SolicitudRegistroCancha de CanchaController. Sin id ni estado: los pone el servidor. */
export interface DatosRegistroCancha {
  nombre: string;
  tipoCanchaId: string;
  precioHora: number;
}

/** RespuestaRegistroCancha de CanchaController. La pantalla solo usa el mensaje (EXI-CAN-01). */
interface RespuestaRegistroCancha {
  codigo: string;
  mensaje: string;
  id: string;
}

/** NombreCanchaDisponible.Respuesta de CanchaController. codigo y mensaje solo llegan si no está disponible. */
interface RespuestaNombreDisponible {
  disponible: boolean;
  codigo?: string;
  mensaje?: string;
}

/**
 * Canchas de un escenario (HU6) contra CanchaController. No valida nada: las reglas las decide el
 * backend (RT-01) y sus errores llegan a la pantalla tal como los responde.
 */
@Injectable({ providedIn: 'root' })
export class CanchasService {
  private readonly http = inject(HttpClient);

  /** CA1: la lista que se actualiza después de registrar. */
  listar(escenarioId: string): Observable<Cancha[]> {
    return this.http.get<Cancha[]>(this.urlCanchas(escenarioId));
  }

  /** CA1. Devuelve el mensaje de éxito (EXI-CAN-01) para mostrarlo en la pantalla. */
  registrar(escenarioId: string, datos: DatosRegistroCancha): Observable<string> {
    // AG-06: el nombre sin espacios en los extremos, como lo recorta SolicitudRegistroCancha
    const solicitud: DatosRegistroCancha = { ...datos, nombre: datos.nombre.trim() };
    return this.http
      .post<RespuestaRegistroCancha>(this.urlCanchas(escenarioId), solicitud)
      .pipe(map((respuesta) => respuesta.mensaje));
  }

  /** CA8. null si el nombre está libre; si no, el mensaje de ERR-CAN-03 tal como llega. */
  nombreDisponible(escenarioId: string, nombre: string): Observable<string | null> {
    const params = new HttpParams({ fromObject: { nombre: nombre.trim() } });
    return this.http
      .get<RespuestaNombreDisponible>(`${this.urlCanchas(escenarioId)}/nombre-disponible`, { params })
      .pipe(map((respuesta) => (respuesta.disponible ? null : (respuesta.mensaje ?? null))));
  }

  /** CA10: el catálogo de tipos, solo para leer. */
  tiposCancha(): Observable<TipoCancha[]> {
    return this.http.get<TipoCancha[]>(`${environment.apiUrl}/tipos-cancha`);
  }

  private urlCanchas(escenarioId: string): string {
    return `${environment.apiUrl}/escenarios/${encodeURIComponent(escenarioId)}/canchas`;
  }
}
