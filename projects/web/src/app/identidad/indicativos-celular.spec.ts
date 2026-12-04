import catalogo from '../core/catalogo-mensajes.json';
import { INDICATIVOS_CELULAR, INDICATIVO_POR_DEFECTO, separarCelular, unirCelular } from './indicativos-celular';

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

describe('unirCelular y separarCelular', () => {
  // Un número válido de cada país (PAR-USU-13), como lo guarda el backend
  const ejemplos = [
    ['CO', '3004567812'],
    ['VE', '4121234567'],
    ['EC', '991234567'],
    ['PE', '912345678'],
    ['PA', '61234567'],
    ['MX', '5512345678'],
    ['US', '2025550123'],
    ['ES', '612345678'],
    ['AR', '91123456789'],
  ] as const;

  it('HU1 CA14, HU3 CA9: unirCelular pone el + y el indicativo del país antes del número', () => {
    expect(unirCelular('CO', '3004567812')).toBe('+573004567812');
    expect(unirCelular('US', ' 2025550123 ')).toBe('+12025550123');
  });

  it('HU3 CA1: separarCelular devuelve el país y el número sin indicativo, para cada país', () => {
    for (const [codigo, numero] of ejemplos) {
      const completo = unirCelular(codigo, numero);
      expect(separarCelular(completo)).toEqual({ indicativo: codigo, numero });
    }
  });

  it('HU3 P6: un celular sin indicativo admitido queda en Colombia, con los dígitos sin el +', () => {
    expect(separarCelular('+3005697411')).toEqual({ indicativo: 'CO', numero: '3005697411' });
  });
});
