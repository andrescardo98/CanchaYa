import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Los parámetros de GET /api/canchas/busqueda. Todos son opcionales: los vacíos no se envían.
 * `fecha` (aaaa-mm-dd) y `hora` (hh:00) van como texto, tal como los da la respuesta y la lista
 * de horas, sin pasar por Date (P-P6).
 */
export interface FiltrosBusqueda {
  latitud?: number | null;
  longitud?: number | null;
  radioKm?: number | null;
  departamentoId?: string | null;
  ciudadId?: string | null;
  tipoCanchaId?: string | null;
  fecha?: string | null;
  hora?: string | null;
}

/**
 * RespuestaBusquedaCanchas.Resultado del backend: una cancha. Los ids sirven para ir al perfil
 * (CA8), pero no se muestran (AG-14). latitud y longitud son las del escenario, para el mapa (P9).
 */
export interface CanchaEncontrada {
  escenarioId: string;
  nombreEscenario: string;
  latitud: number;
  longitud: number;
  canchaId: string;
  nombreCancha: string;
  tipoCancha: string;
  precioHora: number;
  /** null sin la ubicación del jugador (CA2). */
  distanciaKm: number | null;
  /** null si el escenario no tiene reseñas (AG-20). */
  calificacionPromedio: number | null;
}

/**
 * RespuestaBusquedaCanchas del backend. Los límites del radio y de la fecha llegan para que la
 * pantalla no los escriba fijos (regla 7). codigo y mensaje solo llegan con INF-ESC-01 o INF-ESC-03.
 */
export interface RespuestaBusquedaCanchas {
  resultados: CanchaEncontrada[];
  /** El radio aplicado; null sin ubicación (CA2). */
  radioKm: number | null;
  radioMinimoKm: number;
  radioMaximoKm: number;
  fechaMinima: string;
  fechaMaxima: string;
  codigo: string | null;
  mensaje: string | null;
}

/**
 * Búsqueda pública de canchas (HU18) contra BusquedaCanchasController. No decide nada: los filtros,
 * el radio por defecto y la disponibilidad los resuelve el backend (RT-01).
 */
@Injectable({ providedIn: 'root' })
export class BusquedaCanchasService {
  private readonly http = inject(HttpClient);

  buscar(filtros: FiltrosBusqueda): Observable<RespuestaBusquedaCanchas> {
    // CA10: sin radio el backend usa el de por defecto, así que un filtro vacío no se envía
    let params = new HttpParams();
    for (const [nombre, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== undefined && valor !== '') {
        params = params.set(nombre, String(valor));
      }
    }
    return this.http.get<RespuestaBusquedaCanchas>(`${environment.apiUrl}/canchas/busqueda`, {
      params,
    });
  }
}
