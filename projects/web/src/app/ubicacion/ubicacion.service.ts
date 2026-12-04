import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

/** UbicacionController.Opcion: un departamento o una ciudad para una lista de selección. */
export interface Opcion {
  id: string;
  nombre: string;
}

/**
 * Catálogo de departamentos y ciudades (UbicacionController), de solo lectura y público (AG-11).
 * Lo usa el registro de escenario (HU5) y lo usará la búsqueda de canchas (HU18).
 */
@Injectable({ providedIn: 'root' })
export class UbicacionService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/departamentos`;

  departamentos(): Observable<Opcion[]> {
    return this.http.get<Opcion[]>(this.url);
  }

  /** CA6 de HU5: solo las ciudades del departamento, ordenadas por nombre en el backend. */
  ciudades(departamentoId: string): Observable<Opcion[]> {
    return this.http.get<Opcion[]>(`${this.url}/${departamentoId}/ciudades`);
  }
}
