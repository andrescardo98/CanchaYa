import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { TipoCancha } from './canchas.service';

/** SolicitudRegistroTipoCancha de TipoCanchaController. Sin id: lo pone el servidor. */
export interface DatosRegistroTipoCancha {
  codigo: string;
  nombre: string;
  capacidadJugadores: number;
}

/** RespuestaRegistroTipoCancha de TipoCanchaController. La pantalla solo usa el mensaje (EXI-TCA-01). */
interface RespuestaRegistroTipoCancha {
  codigo: string;
  mensaje: string;
  id: string;
}

/** RespuestaModificarTipoCancha de TipoCanchaController (HU16). */
interface RespuestaModificarTipoCancha {
  codigo: string;
  mensaje: string;
  tipoCancha: TipoCancha;
}

/** HU16: el mensaje de éxito (EXI-TCA-02) y el tipo como quedó guardado, para mostrarlo en el formulario (AG-04). */
export interface TipoCanchaModificado {
  mensaje: string;
  tipoCancha: TipoCancha;
}

/** CodigoTipoCanchaDisponible.Respuesta de TipoCanchaController. codigo y mensaje solo llegan si no está disponible. */
interface RespuestaCodigoDisponible {
  disponible: boolean;
  codigo?: string;
  mensaje?: string;
}

/**
 * Catálogo de tipos de cancha (HU15 y HU16) contra TipoCanchaController. No valida nada: las reglas las
 * decide el backend (RT-01) y sus errores llegan a la pantalla tal como los responde.
 */
@Injectable({ providedIn: 'root' })
export class TiposCanchaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/tipos-cancha`;

  /** CA1: la lista que se actualiza después de registrar, ordenada por código. */
  listar(): Observable<TipoCancha[]> {
    return this.http.get<TipoCancha[]>(this.url);
  }

  /** CA1. Devuelve el mensaje de éxito (EXI-TCA-01) para mostrarlo en la pantalla. */
  registrar(datos: DatosRegistroTipoCancha): Observable<string> {
    // AG-06: sin espacios en los extremos, como los recorta SolicitudRegistroTipoCancha
    const solicitud: DatosRegistroTipoCancha = {
      ...datos,
      codigo: datos.codigo.trim(),
      nombre: datos.nombre.trim(),
    };
    return this.http
      .post<RespuestaRegistroTipoCancha>(this.url, solicitud)
      .pipe(map((respuesta) => respuesta.mensaje));
  }

  /** HU16, CA1. El id va en la ruta; el cuerpo lleva los tres datos, también los que no cambiaron. */
  modificar(id: string, datos: DatosRegistroTipoCancha): Observable<TipoCanchaModificado> {
    // AG-06: sin espacios en los extremos, como los recorta SolicitudModificarTipoCancha
    const solicitud: DatosRegistroTipoCancha = {
      ...datos,
      codigo: datos.codigo.trim(),
      nombre: datos.nombre.trim(),
    };
    return this.http
      .put<RespuestaModificarTipoCancha>(`${this.url}/${id}`, solicitud)
      .pipe(map(({ mensaje, tipoCancha }) => ({ mensaje, tipoCancha })));
  }

  /** CA8. null si el código está libre; si no, el mensaje de ERR-TCA-02 tal como llega. */
  codigoDisponible(codigo: string): Observable<string | null> {
    const params = new HttpParams({ fromObject: { codigo: codigo.trim() } });
    return this.http
      .get<RespuestaCodigoDisponible>(`${this.url}/codigo-disponible`, { params })
      .pipe(map((respuesta) => (respuesta.disponible ? null : (respuesta.mensaje ?? null))));
  }
}
