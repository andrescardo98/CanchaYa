import { HttpClient } from '@angular/common/http';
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

/** El enum EstadoEscenario de escenarios.domain en el backend. */
export type EstadoEscenario = 'ACTIVO' | 'INACTIVO';

/** Lo que usa el encabezado de las pantallas del escenario: su nombre y su estado (P2 de HU6). */
export interface EncabezadoEscenario {
  id: string;
  nombre: string;
  estado: EstadoEscenario;
}

/**
 * Escenarios del administrador de cancha contra EscenarioController. No valida nada, tampoco las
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
}

function vacioANulo(texto: string | null): string | null {
  const recortado = texto?.trim() ?? '';
  return recortado === '' ? null : recortado;
}
