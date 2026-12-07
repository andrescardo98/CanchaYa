import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

/** El enum EstadoEscenario de escenarios.domain en el backend. */
export type EstadoEscenario = 'ACTIVO' | 'INACTIVO';

/** Lo que usa el encabezado de las pantallas del escenario: su nombre y su estado (P2 de HU6). */
export interface EncabezadoEscenario {
  id: string;
  nombre: string;
  estado: EstadoEscenario;
}

/**
 * Escenarios del administrador de cancha contra EscenarioController. GET /api/escenarios/{id} (HU8)
 * solo responde al propietario; si no lo es, o el escenario no existe, el error llega tal como lo
 * responde el backend (ERR-ESC-07 o ERR-ESC-06).
 */
@Injectable({ providedIn: 'root' })
export class EscenariosService {
  private readonly http = inject(HttpClient);

  /** P2 de HU6: de RespuestaEscenario solo se toman el nombre y el estado. */
  consultar(id: string): Observable<EncabezadoEscenario> {
    return this.http
      .get<EncabezadoEscenario>(`${environment.apiUrl}/escenarios/${encodeURIComponent(id)}`)
      .pipe(map(({ id, nombre, estado }) => ({ id, nombre, estado })));
  }
}
