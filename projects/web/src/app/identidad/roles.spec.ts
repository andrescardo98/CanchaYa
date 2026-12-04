import { NOMBRE_ROL } from './roles';

describe('NOMBRE_ROL', () => {
  it('HU3 CA1: tiene el nombre visible de los tres roles del backend', () => {
    expect(NOMBRE_ROL).toEqual({
      JUGADOR: 'Jugador',
      ADMINISTRADOR_CANCHA: 'Administrador de cancha',
      ADMINISTRADOR_SISTEMA: 'Administrador del sistema',
    });
  });
});
