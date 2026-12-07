import { Component } from '@angular/core';

/**
 * Componente vacío provisional para las páginas de inicio que aún no existen (P5 de la
 * especificación de HU2). Sin texto, porque todo texto sale del catálogo (regla 6).
 * Lo reemplaza la HU de cada pantalla: solo queda /canchas (HU18).
 * /mis-escenarios ya no la usa: lleva al registro de escenario (P1 de HU5). /administracion
 * tampoco: lleva a la administración de escenarios (P6 de HU13).
 */
@Component({
  selector: 'app-pagina-pendiente',
  template: '',
})
export class PaginaPendiente {}
