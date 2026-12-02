/** El código de cada valor del enum IndicativoCelular de identidad.domain en el backend (ISO 3166-1). */
export type CodigoPais = 'CO' | 'VE' | 'EC' | 'PE' | 'PA' | 'MX' | 'US' | 'ES' | 'AR';

export interface IndicativoCelular {
  codigo: CodigoPais;
  pais: string;
  /** Solo los dígitos, sin el «+». */
  indicativo: string;
  /** Ruta del SVG en public/banderas (copiados de flag-icons, licencia MIT). Es relativa al base href. */
  bandera: string;
}

function pais(codigo: CodigoPais, nombre: string, indicativo: string): IndicativoCelular {
  return { codigo, pais: nombre, indicativo, bandera: `banderas/${codigo.toLowerCase()}.svg` };
}

/**
 * Opciones del selector de indicativo del celular (política 17, PAR-USU-13). Es una regla fija y el
 * backend no tiene un servicio que la entregue, así que la lista va aquí (P1 de HU1-formato-celular),
 * como TIPOS_DOCUMENTO. El formato de cada país sale del catálogo (formatos.numeroCelular.<ISO>) y lo
 * valida el backend (ERR-USU-17, P2).
 */
export const INDICATIVOS_CELULAR: readonly IndicativoCelular[] = [
  pais('CO', 'Colombia', '57'),
  pais('VE', 'Venezuela', '58'),
  pais('EC', 'Ecuador', '593'),
  pais('PE', 'Perú', '51'),
  pais('PA', 'Panamá', '507'),
  pais('MX', 'México', '52'),
  pais('US', 'Estados Unidos', '1'),
  pais('ES', 'España', '34'),
  pais('AR', 'Argentina', '54'),
];

export const INDICATIVO_POR_DEFECTO: CodigoPais = 'CO';
