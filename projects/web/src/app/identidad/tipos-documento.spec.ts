import { TestBed } from '@angular/core/testing';
import { MensajesService } from '../core/mensajes.service';
import { TIPOS_DOCUMENTO } from './tipos-documento';

describe('TIPOS_DOCUMENTO', () => {
  it('P8: son los cinco tipos admitidos (PAR-USU-03), en el orden del backend', () => {
    expect(TIPOS_DOCUMENTO.map((tipo) => tipo.codigo)).toEqual(['CC', 'CE', 'TI', 'PASAPORTE', 'NIT']);
  });

  it('P1: el catálogo tiene la ayuda del formato de cada tipo', () => {
    const mensajes = TestBed.inject(MensajesService);
    for (const { codigo } of TIPOS_DOCUMENTO) {
      expect(mensajes.formatoEsperado(`numeroDocumento.${codigo}`)).not.toBe('');
    }
  });
});
