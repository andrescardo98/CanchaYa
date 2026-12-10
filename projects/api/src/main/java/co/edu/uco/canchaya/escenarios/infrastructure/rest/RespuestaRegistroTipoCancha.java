package co.edu.uco.canchaya.escenarios.infrastructure.rest;

import java.util.UUID;

// HU15, CA1: la pantalla solo usa el mensaje (EXI-TCA-01); el id no se muestra (AG-14)
record RespuestaRegistroTipoCancha(String codigo, String mensaje, UUID id) {
}
