# Informe de integracion - Los Chunos Sprint 2

## Alcance segun backlog

Sprint 2 completa las historias restantes de pedidos y pagos.

| Historia | Responsable | Estado | Evidencia |
|---|---|---|---|
| HU-PED-04 - Actualizar estado del pedido | Alison | Completa | `PUT /api/pedidos/:id/estado` y selector en `ListadoPedidos.jsx` |
| HU-PED-05 - Consultar historial de pedido | Alison | Completa | `GET /api/pedidos/:id/historial` y pantalla `HistorialPedidoView.jsx` |
| HU-PED-06 - Reintentar notificacion a cocina | Ricardo | Completa | `POST /api/pedidos/:id/reintentar-cocina` |
| HU-PAG-03 - Aplicar promociones y descuentos | Alison | Completa | `Promocion`, `POST /api/pagos/promociones/validar` y descuento en pago |
| HU-PAG-04 - Emitir comprobante de pago | Alison | Completa | `ComprobantePago.jsx` y `GET /api/pagos/:id/comprobante` |
| HU-PAG-05 - Validar pago QR | Alison | Completa | `SeleccionarPago.jsx` y `POST /api/pagos/qr` |
| HU-PAG-06 - Emitir factura | Alison | Completa | Accion Facturar y `POST /api/pagos/factura` |
| HU-PAG-07 - Historial de ventas y pagos | Vania | Completa | `HistorialPagos.jsx` y `GET /api/pagos/historial` |
| HU-PAG-08 - Anular pago | Vania | Completa | Accion Anular y `POST /api/pagos/anular` |
| HU-PAG-09 - Notificar consumo al cajero | Vania | Completa | `NotificarConsumoCaja.jsx`, Caja y `POST /api/pedidos/:id/consumo-caja` |
| HU-PAG-10 - Cerrar cuenta de mesa | Vania | Completa | `CerrarMesaView.jsx`, `POST /api/pedidos/:id/cerrar` y cobro permitido en estado `CERRADO` |
| HU-PAG-11 - Pago delivery contra entrega | Vania | Completa | `GET /api/pedidos/delivery/pendientes` y `POST /api/pagos/delivery` |
| HU-PAG-12 - Incidencia por delivery no pagado | Vania | Completa | `PagoDeliveryView.jsx` y `POST /api/pagos/delivery/incidencia` |

## Cambios integrados

- Modelo `Promocion` y promociones iniciales `CHUNOS10` y `MESA15`.
- Campos de descuento y promocion aplicada en `Pago`.
- Estado `INCIDENCIA` en `Pedido`.
- Flujo HU-PAG-09 para agregar consumo adicional a una mesa abierta y enviarlo a caja.
- Caja muestra mesas abiertas con consumo total y pedidos listos o cerrados para cobro.
- Cerrar cuenta de mesa ahora habilita el cobro porque `CERRADO` es aceptado por la pantalla y por la API de seleccion de metodo.
- Historial registra el evento `CONSUMO_ENVIADO_CAJA` con detalle de productos agregados y total actualizado.

## Verificacion recomendada

```powershell
cd backend
node --check src\index.js
node --check src\controllers\pedidos.controller.js
node --check src\controllers\pagos.controller.js
```

```powershell
cd frontend
npm.cmd run lint
npm.cmd run build
```

Smoke test funcional minimo:

- Crear pedido de mesa.
- Enviar consumo adicional a caja desde `Consumo caja`.
- Confirmar que Caja muestra la mesa con total actualizado.
- Cerrar mesa.
- Procesar pago del pedido en estado `CERRADO`.
- Revisar historial del pedido y comprobar `CONSUMO_ENVIADO_CAJA`.

## Decision

Sprint 2 queda alineado con el backlog completo. La principal brecha detectada era HU-PAG-09 y fue cubierta con flujo especifico de consumo adicional, visibilidad en caja e historial auditable.
