# HU7 · Tareas (solo la pantalla)

[spec.md](spec.md) está **Implementada** (pantalla, 6-dic-2026). El backend ya está implementado. Se implementó después de unir HU6, con esta rama actualizada sobre `main` (P2). En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Catálogo · Sección `dias` en `scripts/exportar_docs.py` (después de `estados`, de HU6), `catalogo-mensajes.json` regenerado y `MensajesService.dia(valor)` (P4). INF-HOR-02 pasa a T3: todavía no está en el Excel (P6b)
- [x] T2 · Pantalla · `escenarios/horarios.service.ts` (`listar`, `definir`) con sus pruebas (CA1)
- [x] T3 · Pantalla · INF-HOR-02 en el Excel y `catalogo-mensajes.json` regenerado (P6b). Componente `escenarios/horarios-escenario` con el encabezado de HU6, la lista de los siete días con INF-HOR-02 en los vacíos y la ruta `/mis-escenarios/:escenarioId/horarios` (P1, P2, P6); errores al abrir (CA1, CA7, AG-10)
- [x] T4 · Pantalla · Formulario «Nuevo horario»: día y las dos listas de horas en punto (inicio 00:00 a 22:00, fin 01:00 a 23:00), con ERR-GEN-01 y ERR-HOR-03 al salir de cada campo y al guardar (CA2, CA5, CA8, P3)
- [x] T5 · Pantalla · Envío y respuestas del backend: éxito con EXI-HOR-01, formulario limpio y lista recargada; errores junto a su campo o en el aviso (CA1, CA2, CA3, CA4, CA5, CA6, CA8, AG-10)
- [x] T6 · Verificación · `npx ng lint`, `npx ng test --watch=false` (303 pruebas) y `npx ng build` en verde; la revisión en el navegador, en celular y computador, queda en las instrucciones del PR; estado en **Implementada** y `/pull-request`
