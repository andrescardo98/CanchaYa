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

/** RespuestaPerfil.Perfil de UsuarioController (HU3). No trae la contraseña (AG-13) ni la fecha de registro (AG-14). */
export interface Perfil {
  id: string;
  nombre: string;
  correoElectronico: string;
  numeroCelular: string;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  rol: Rol;
}

/**
 * Lo que se envía en SolicitudActualizarPerfil (HU3). nuevaContrasena vacía conserva la actual (CA4).
 * El documento y el rol no se envían: no se pueden modificar (P4 de la especificación).
 */
export interface DatosPerfil {
  nombre: string;
  correoElectronico: string;
  numeroCelular: string;
  nuevaContrasena: string;
}

/** Lo que usa la pantalla del PUT: el mensaje de éxito (EXI-USU-02) y los datos guardados (CA1). */
export interface PerfilActualizado {
  mensaje: string;
  perfil: Perfil;
}

/** RespuestaPerfil de UsuarioController. codigo y mensaje solo llegan en el PUT. */
interface RespuestaPerfil {
  codigo?: string;
  mensaje?: string;
  perfil: Perfil;
}

/**
 * Registro de usuarios (HU1) y perfil (HU3) contra UsuarioController. No valida nada: las reglas las decide el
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

  /** HU3, CA1: los datos que llenan el formulario «Mi perfil». Solo los recibe el dueño (política 9). */
  consultarPerfil(id: string): Observable<Perfil> {
    return this.http
      .get<RespuestaPerfil>(`${this.url}/${encodeURIComponent(id)}`)
      .pipe(map((respuesta) => respuesta.perfil));
  }

  /** HU3, CA1: guarda el perfil y devuelve EXI-USU-02 con los datos que quedaron guardados. */
  actualizarPerfil(id: string, datos: DatosPerfil): Observable<PerfilActualizado> {
    // AG-06: todo sin espacios en los extremos, como lo recorta SolicitudActualizarPerfil; la contraseña, tal cual
    const solicitud = {
      nombre: datos.nombre.trim(),
      correoElectronico: datos.correoElectronico.trim(),
      numeroCelular: datos.numeroCelular.trim(),
      // CA4: vacía no se envía y el backend conserva la contraseña actual
      ...(datos.nuevaContrasena ? { nuevaContrasena: datos.nuevaContrasena } : {}),
    };
    return this.http
      .put<RespuestaPerfil>(`${this.url}/${encodeURIComponent(id)}`, solicitud)
      .pipe(map((respuesta) => ({ mensaje: respuesta.mensaje ?? '', perfil: respuesta.perfil })));
  }
}
