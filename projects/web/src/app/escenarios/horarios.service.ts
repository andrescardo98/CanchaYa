import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

/** Valores del enum DiaSemana del backend. Los nombres que se muestran salen del catálogo (P4 de HU7). */
export type DiaSemana = 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES' | 'SABADO' | 'DOMINGO';

/** RespuestaHorario de HorarioController: las horas llegan como texto hh:mm. */
export interface Horario {
  id: string;
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
}

/** SolicitudDefinirHorario. */
export interface DatosHorario {
  diaSemana: DiaSemana;
  horaInicio: string;
  horaFin: string;
}

/** RespuestaDefinirHorario. La pantalla usa el mensaje (EXI-HOR-01) y vuelve a pedir la lista. */
interface RespuestaDefinirHorario {
  codigo: string;
  mensaje: string;
  horario: Horario;
}

/**
 * Horarios de atención de un escenario contra HorarioController. No valida nada: las reglas
 * (propietario, horas en punto, fin mayor que inicio, cruces) las decide el backend (RT-01) y
 * sus errores llegan tal como los responde.
 */
@Injectable({ providedIn: 'root' })
export class HorariosService {
  private readonly http = inject(HttpClient);

  /** CA1 de HU7: la lista del escenario, ordenada por el backend de lunes a domingo y por hora. */
  listar(escenarioId: string): Observable<Horario[]> {
    return this.http.get<Horario[]>(this.url(escenarioId));
  }

  /** CA1 de HU7. Devuelve el mensaje de éxito (EXI-HOR-01). */
  definir(escenarioId: string, datos: DatosHorario): Observable<string> {
    return this.http
      .post<RespuestaDefinirHorario>(this.url(escenarioId), datos)
      .pipe(map((respuesta) => respuesta.mensaje));
  }

  private url(escenarioId: string): string {
    // El id viene de la dirección de la pantalla: se codifica para que no cambie la ruta del backend
    return `${environment.apiUrl}/escenarios/${encodeURIComponent(escenarioId)}/horarios`;
  }
}
