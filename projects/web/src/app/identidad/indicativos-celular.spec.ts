import catalogo from '../core/catalogo-mensajes.json';
import { INDICATIVOS_CELULAR, INDICATIVO_POR_DEFECTO } from './indicativos-celular';

const formatos: Record<string, string> = catalogo.formatos;

describe('INDICATIVOS_CELULAR', () => {
  it('P1: son los nueve países de PAR-USU-13, en el orden del backend, con Colombia de primera', () => {
    expect(INDICATIVOS_CELULAR.map((i) => `${i.codigo} +${i.indicativo}`)).toEqual([
      'CO +57',
      'VE +58',
      'EC +593',
      'PE +51',
      'PA +507',
      'MX +52',
      'US +1',
      'ES +34',
      'AR +54',
    ]);
    expect(INDICATIVO_POR_DEFECTO).toBe('CO');
  });

  it('P4: cada país tiene su bandera en public/banderas, con el código ISO en minúscula', () => {
    for (const { codigo, bandera } of INDICATIVOS_CELULAR) {
      expect(bandera).toBe(`banderas/${codigo.toLowerCase()}.svg`);
    }
  });

  it('P1: el catálogo tiene la ayuda del formato de cada país (formatos.numeroCelular.<ISO>)', () => {
    for (const { codigo } of INDICATIVOS_CELULAR) {
      expect(formatos[`numeroCelular.${codigo}`]).toBeTruthy();
    }
  });

  it('ningún indicativo es el comienzo de otro', () => {
    for (const a of INDICATIVOS_CELULAR) {
      for (const b of INDICATIVOS_CELULAR) {
        if (a !== b) {
          expect(b.indicativo.startsWith(a.indicativo)).toBe(false);
        }
      }
    }
  });
});
