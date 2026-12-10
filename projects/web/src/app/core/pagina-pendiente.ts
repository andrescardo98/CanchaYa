import { Component } from '@angular/core';

/**
 * Componente vacío provisional para las páginas de inicio que aún no existen (P5 de la
 * especificación de HU2). Sin texto, porque todo texto sale del catálogo (regla 6).
 * Lo reemplaza la HU de cada pantalla: quedan /canchas (HU18) y /canchas/:canchaId/disponibilidad
 * (HU20), a la que lleva «Ver disponibilidad» de la ficha del escenario (P7 de HU19).
 * /mis-escenarios ya no la usa: lleva al registro de escenario (P1 de HU5). /administracion
 * tampoco: lleva a la administración de escenarios (P6 de HU13).
 */
@Component({
  selector: 'app-pagina-pendiente',
  template: '',
})
export class PaginaPendiente {}
