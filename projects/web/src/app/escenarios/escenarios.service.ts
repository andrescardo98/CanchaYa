import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';

/** SolicitudRegistroEscenario de EscenarioController: la parte «datos». Las fotos van aparte. */
export interface DatosRegistroEscenario {
  nombre: string;
  descripcion: string | null;
  direccion: string;
  ciudadId: string;
  latitud: number;
  longitud: number;
  telefonoContacto: string;
  correoContacto: string | null;
}

/** RespuestaRegistroEscenario. La pantalla solo usa el mensaje (EXI-ESC-01); el id no se muestra (AG-14). */
interface RespuestaRegistroEscenario {
  codigo: string;
  mensaje: string;
  id: string;
}

/**
 * El enum EstadoEscenario de escenarios.domain en el backend. Su nombre visible sale de
 * MensajesService.estado() (P9 de HU13).
 */
export type EstadoEscenario = 'ACTIVO' | 'INACTIVO';

/** Lo que usa el encabezado de las pantallas del escenario: su nombre y su estado (P2 de HU6). */
export interface EncabezadoEscenario {
  id: string;
  nombre: string;
  estado: EstadoEscenario;
}

/**
 * RespuestaEscenarioAdministracion: una fila de la lista de HU13 (CA1). El id sirve para cambiar
 * el estado y no se muestra (AG-14); del propietario solo llega el nombre (AG-15).
 */
export interface EscenarioAdministracion {
  id: string;
  nombre: string;
  ciudad: string;
  propietario: string;
  estado: EstadoEscenario;
}

/** Lo que la pantalla usa de RespuestaCambioEstado: EXI-ESC-03 y el nuevo estado para la fila (P4 de HU13). */
export interface ResultadoCambioEstado {
  mensaje: string;
  estado: EstadoEscenario;
}

/** RespuestaCambioEstado de EscenarioController. */
interface RespuestaCambioEstado extends ResultadoCambioEstado {
  codigo: string;
  id: string;
}

/** RespuestaCanchaPerfil: una cancha publicable de la ficha (CA1). El id lleva a su disponibilidad (CA5). */
export interface CanchaPerfil {
  id: string;
  nombre: string;
  tipoCancha: string;
  precioHora: number;
}

/**
 * RespuestaPerfilEscenario: la ficha pública del escenario (HU19). Sin administrador, celular personal
 * ni estado. Sin calificaciones, calificacionPromedio es null y codigo y mensaje traen INF-RSE-01 (CA2);
 * sin fotos, fotos es [] (CA3).
 */
export interface PerfilEscenario {
  id: string;
  nombre: string;
  descripcion: string | null;
  direccion: string;
  ciudad: string;
  departamento: string;
  latitud: number;
  longitud: number;
  telefonoContacto: string;
  correoContacto: string | null;
  fotos: string[];
  canchas: CanchaPerfil[];
  calificacionPromedio: number | null;
  codigo: string | null;
  mensaje: string | null;
}

/**
 * Escenarios contra EscenarioController: el registro del administrador de cancha (HU5), la
 * administración del administrador del sistema (HU13) y la ficha pública (HU19). No valida nada, tampoco las
 * fotos (P4 de HU5): las reglas las decide el backend (RT-01) y sus errores llegan tal como los responde.
 */
@Injectable({ providedIn: 'root' })
export class EscenariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/escenarios`;

  /**
   * CA1 de HU5. Envía un formulario con archivos (multipart): la parte «datos» en JSON y una parte
   * «fotos» por cada archivo, como lo reciben los @RequestPart del controlador. El navegador pone el
   * Content-Type con su separador: por eso no se fija aquí. Devuelve el mensaje de éxito (EXI-ESC-01).
   */
  registrar(datos: DatosRegistroEscenario, fotos: File[]): Observable<string> {
    // AG-06: sin espacios en los extremos y los opcionales en blanco como no enviados, igual que el record
    const solicitud: DatosRegistroEscenario = {
      ...datos,
      nombre: datos.nombre.trim(),
      descripcion: vacioANulo(datos.descripcion),
      direccion: datos.direccion.trim(),
      telefonoContacto: datos.telefonoContacto.trim(),
      correoContacto: vacioANulo(datos.correoContacto),
    };

    const cuerpo = new FormData();
    // Con el tipo application/json, Spring convierte la parte en el record
    cuerpo.append('datos', new Blob([JSON.stringify(solicitud)], { type: 'application/json' }));
    fotos.forEach((foto) => cuerpo.append('fotos', foto, foto.name));

    return this.http
      .post<RespuestaRegistroEscenario>(this.url, cuerpo)
      .pipe(map((respuesta) => respuesta.mensaje));
  }

  /**
   * P2 de HU6: GET /api/escenarios/{id} (HU8) solo responde al propietario. De RespuestaEscenario solo
   * se toman el nombre y el estado; si no es el propietario o el escenario no existe, el error llega
   * tal como lo responde el backend (ERR-ESC-07 o ERR-ESC-06).
   */
  consultar(id: string): Observable<EncabezadoEscenario> {
    return this.http
      .get<EncabezadoEscenario>(`${this.url}/${encodeURIComponent(id)}`)
      .pipe(map(({ id, nombre, estado }) => ({ id, nombre, estado })));
  }

  /**
   * CA1 de HU19. Es público: sin sesión, el interceptor no agrega el token (CA6). Qué canchas salen, el
   * promedio y si el escenario está activo los decide el backend (RT-01); ERR-ESC-06 llega como error (CA4).
   */
  consultarPerfil(id: string): Observable<PerfilEscenario> {
    return this.http.get<PerfilEscenario>(`${this.url}/${encodeURIComponent(id)}/perfil`);
  }

  /**
   * CA1 de HU13. Sin estado trae todos; con estado, solo los de ese estado. El backend los entrega
   * ordenados por nombre y revisa el rol (ERR-GEN-06): aquí no se filtra ni se ordena nada.
   */
  listarAdministracion(estado?: EstadoEscenario): Observable<EscenarioAdministracion[]> {
    const params = estado ? new HttpParams().set('estado', estado) : undefined;
    return this.http.get<EscenarioAdministracion[]>(this.url, { params });
  }

  /**
   * CA2 y CA3 de HU13. Envía el nuevo estado y devuelve EXI-ESC-03 con el estado que quedó guardado.
   * Las reglas (CA4 a CA7) las decide el backend y sus errores llegan tal como los responde.
   */
  cambiarEstado(id: string, estado: EstadoEscenario): Observable<ResultadoCambioEstado> {
    return this.http
      .patch<RespuestaCambioEstado>(`${this.url}/${id}/estado`, { estado })
      .pipe(map(({ mensaje, estado: nuevo }) => ({ mensaje, estado: nuevo })));
  }
}

function vacioANulo(texto: string | null): string | null {
  const recortado = texto?.trim() ?? '';
  return recortado === '' ? null : recortado;
}
