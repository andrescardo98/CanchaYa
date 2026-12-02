/** El enum TipoDocumento de identidad.domain en el backend. */
export type TipoDocumento = 'CC' | 'CE' | 'TI' | 'PASAPORTE' | 'NIT';

/**
 * Opciones de «Tipo de documento» en el registro (HU1). PAR-USU-03 es una regla fija y el backend no
 * tiene un servicio que la entregue, así que la lista va aquí (P8 de la especificación). Solo lleva
 * el código y el nombre visible: el formato de cada tipo sale del catálogo (formatos.numeroDocumento.<TIPO>,
 * P1) y lo valida el backend (ERR-USU-13, P3).
 */
export const TIPOS_DOCUMENTO: readonly { codigo: TipoDocumento; nombre: string }[] = [
  { codigo: 'CC', nombre: 'Cédula de ciudadanía (CC)' },
  { codigo: 'CE', nombre: 'Cédula de extranjería (CE)' },
  { codigo: 'TI', nombre: 'Tarjeta de identidad (TI)' },
  { codigo: 'PASAPORTE', nombre: 'Pasaporte' },
  { codigo: 'NIT', nombre: 'NIT' },
];
