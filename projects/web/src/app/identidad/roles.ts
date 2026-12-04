import { Rol } from './sesion.service';

/** Nombre visible de cada rol del backend, para mostrarlo en «Mi perfil» (HU3) como solo lectura. */
export const NOMBRE_ROL: Record<Rol, string> = {
  JUGADOR: 'Jugador',
  ADMINISTRADOR_CANCHA: 'Administrador de cancha',
  ADMINISTRADOR_SISTEMA: 'Administrador del sistema',
};
