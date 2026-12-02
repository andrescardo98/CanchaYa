import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { Rol } from './sesion.service';
import { TipoDocumento } from './tipos-documento';

/** Los roles que se pueden elegir al registrarse (política 3: el administrador del sistema no se registra). */
export type RolRegistro = Exclude<Rol, 'ADMINISTRADOR_SISTEMA'>;

/** SolicitudRegistro de UsuarioController. */
export interface DatosRegistro {
  nombre: string;
  correoElectronico: string;
  contrasena: string;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  numeroCelular: string;
  rol: RolRegistro;
  autorizacionAcudiente: boolean;
}

/** RespuestaRegistro de UsuarioController. La pantalla solo usa el mensaje (EXI-USU-01). */
interface RespuestaRegistro {
  codigo: string;
  mensaje: string;
}

/** CorreoDisponible.Respuesta de UsuarioController. codigo y mensaje solo llegan si no está disponible. */
interface RespuestaCorreoDisponible {
  disponible: boolean;
  codigo?: string;
  mensaje?: string;
}

/**
 * Registro de usuarios (HU1) contra UsuarioController. No valida nada: las reglas las decide el
 * backend (RT-01) y sus errores llegan a la pantalla tal como los responde.
 */
@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  /** CA1. Devuelve el mensaje de éxito (EXI-USU-01) para mostrarlo en la pantalla de inicio de sesión. */
  registrar(datos: DatosRegistro): Observable<string> {
    // AG-06: todo sin espacios en los extremos, como lo recorta SolicitudRegistro; la contraseña, tal cual
    const solicitud: DatosRegistro = {
      ...datos,
      nombre: datos.nombre.trim(),
      correoElectronico: datos.correoElectronico.trim(),
      numeroDocumento: datos.numeroDocumento.trim(),
      numeroCelular: datos.numeroCelular.trim(),
    };
    return this.http.post<RespuestaRegistro>(this.url, solicitud).pipe(map((respuesta) => respuesta.mensaje));
  }

  /** CA8. null si el correo está libre; si no, el mensaje de ERR-USU-01 tal como llega. */
  correoDisponible(correoElectronico: string): Observable<string | null> {
    const params = new HttpParams({ fromObject: { correoElectronico: correoElectronico.trim() } });
    return this.http
      .get<RespuestaCorreoDisponible>(`${this.url}/correo-disponible`, { params })
      .pipe(map((respuesta) => (respuesta.disponible ? null : (respuesta.mensaje ?? null))));
  }
}
