# Informe de integracion - Los Chunos Sprint 1

## Alcance segun backlog

Sprint 1 corresponde a las historias de alta prioridad de pedidos y pagos:

| Historia | Responsable | Estado | Evidencia |
|---|---|---|---|
| HU-PED-00 - Crear pedido | Ricardo | Completa | `POST /api/pedidos` y pantalla `CrearPedido.jsx` |
| HU-PED-01 - Modificar pedido | Ricardo | Completa | `PUT /api/pedidos/:id`, `GET /api/pedidos/:id` y pantalla `ModificarPedido.jsx` |
| HU-PED-02 - Verificar estado de pedido | Ricardo | Completa | `GET /api/pedidos/:id/estado` y estado visible en listados |
| HU-PED-03 - Notificar pedido a cocina | Ricardo | Completa | Boton Cocina y `POST /api/pedidos/:id/notificar-cocina` |
| HU-PAG-01 - Seleccionar metodo de pago | Alison | Completa | Caja, pantalla `SeleccionarPago.jsx` y `POST /api/pagos/seleccionar-metodo` |
| HU-PAG-02 - Pago en efectivo y cambio | Alison | Completa | `POST /api/pagos/efectivo`, calculo de cambio y comprobante |

## Cambios de integracion realizados

- Se unificaron las rutas React para pedidos, caja, seleccion de pago, historial y delivery.
- Se recupero `GET /api/pedidos` para que listados y caja usen datos reales.
- Se agrego `GET /api/pedidos/:id` con detalle para modificar pedidos reales.
- Se agrego catalogo real de productos con modelo `Producto`, rutas `/api/productos` y pantalla `CatalogoProductos.jsx`.
- Crear y modificar pedido usan productos desde base de datos.
- Se agrego usuario operador configurable para registrar acciones en historial.
- Se conecto la seleccion de metodo de pago y el pago efectivo con cambio automatico.

## Verificacion tecnica

Comandos esperados:

```powershell
cd backend
npm.cmd install --no-audit --no-fund
node --check src\controllers\pedidos.controller.js
node --check src\routes\pedidos.routes.js
```

```powershell
cd frontend
npm.cmd install --no-audit --no-fund
npm.cmd run lint
npm.cmd run build
```

## Decision

Sprint 1 queda alineado con el backlog del Excel. Las historias adicionales que aparecian antes en este informe pertenecen a Sprint 2 y fueron movidas al informe correspondiente.
