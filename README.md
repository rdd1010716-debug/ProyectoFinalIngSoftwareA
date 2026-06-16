# Los Chuños - Sistema de Pedidos y Pagos

Proyecto full stack para el restaurante **Los Chuños**, desarrollado con:

- Backend: Node.js, Express, Sequelize y SQLite.
- Frontend: React, Vite, React Router y Axios.

El sistema cubre los modulos de **Pedidos** y **Pagos** trabajados en Sprint 1 y Sprint 2.

## Requisitos

Instalar antes de ejecutar:

- Node.js 18 o superior.
- npm, incluido con Node.js.
- PowerShell, CMD o terminal equivalente.

No se necesita instalar SQLite por separado. Sequelize crea el archivo `database.sqlite` automaticamente al iniciar el backend.

## Estructura

```text
Los_Chunos_Proyecto_Integrado/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── database.js
│   │   ├── controllers/
│   │   │   ├── pagos.controller.js
│   │   │   ├── pedidos.controller.js
│   │   │   └── productos.controller.js
│   │   ├── models/
│   │   │   ├── Pedido.js
│   │   │   ├── DetallePedido.js
│   │   │   ├── HistorialPedido.js
│   │   │   ├── OrdenCocina.js
│   │   │   ├── Pago.js
│   │   │   ├── Factura.js
│   │   │   ├── AnulacionPago.js
│   │   │   ├── Producto.js
│   │   │   ├── Promocion.js
│   │   │   └── index.js
│   │   ├── routes/
│   │   │   ├── pagos.routes.js
│   │   │   ├── pedidos.routes.js
│   │   │   └── productos.routes.js
│   │   └── index.js
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── modules/
│   │   │   ├── pagos/views/
│   │   │   ├── pedidos/views/
│   │   │   └── productos/views/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── package-lock.json
└── README.md
```

## Instalacion desde cero

Descomprime el ZIP y abre dos terminales: una para backend y otra para frontend.

### 1. Backend

```powershell
cd C:\ruta\donde\descomprimiste\Los_Chunos_Proyecto_Integrado\backend
npm.cmd install
npm.cmd start
```

El backend queda disponible en:

```text
http://localhost:3000
```

Prueba rapida:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Respuesta esperada:

```json
{
  "status": "OK",
  "message": "API is running"
}
```

### 2. Frontend

En otra terminal:

```powershell
cd C:\ruta\donde\descomprimiste\Los_Chunos_Proyecto_Integrado\frontend
npm.cmd install
npm.cmd run dev
```

Vite mostrara una URL similar a:

```text
http://localhost:5173
```

Abre esa URL en el navegador.

## Comandos utiles

Backend:

```powershell
cd backend
npm.cmd start
```

Frontend:

```powershell
cd frontend
npm.cmd run dev
```

Compilar frontend:

```powershell
cd frontend
npm.cmd run build
```

Verificar API:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

## Base de datos

El backend usa SQLite. El archivo se crea automaticamente en:

```text
backend/src/database.sqlite
```

En esta entrega el ZIP incluye `backend/src/database.sqlite` con los productos, promociones y URLs de imagen ya cargados. Si se borra ese archivo, el backend lo vuelve a crear automaticamente con los datos iniciales.

Al iniciar el backend por primera vez:

- Se crean las tablas.
- Se cargan productos iniciales si no existen.
- Se cargan promociones iniciales si no existen.

Productos iniciales: 18 productos activos.

Promociones iniciales:

- `CHUNOS10`: 10% de descuento.
- `MESA15`: 15% de descuento.

## Usuario operador

El frontend inicia en `/login` con seleccion simple de rol. No es autenticacion real de backend; es una separacion operativa para presentar y probar el sistema por responsabilidades.

Roles disponibles:

- **Cajero**: pedidos, caja, cobros, cierre de mesa, comprobantes e historial de pagos.
- **Mesero**: crear pedidos, modificar pedidos y enviar consumo adicional al cajero.
- **Cocina**: revisar pedidos y actualizar su estado de preparación.
- **Despachador**: ver solo pedidos delivery listos, enviar el pedido al repartidor y revisar incidencias de delivery.
- **Repartidor**: registrar pagos delivery contra entrega e incidencias por no pago.
- **Administrador**: acceso completo a pedidos, pagos, delivery, catálogo e historial.

Cada rol asigna internamente un ID de usuario para registrar acciones en historial.

## Evidencia y alcance de implementación

- **Actualización en tiempo real**: el backend expone `GET /api/eventos` con SSE y el frontend consume ese canal con `EventSource` en `frontend/src/services/realtime.js`, refrescando pedidos, caja, delivery, historial y catálogo sin recargar manualmente.
- **Despachador**: por decisión de flujo, no cambia estados libremente desde el selector general. Su acción formal es `POST /api/pedidos/:id/asignar-delivery`: cuando cocina deja un pedido delivery en `LISTO`, el despachador lo envía al panel del repartidor como `EN_DELIVERY`.
- **Autenticación**: el login es un selector operativo de roles para presentación académica. No implementa sesiones reales, contraseñas, JWT ni permisos criptográficamente verificables en backend.
- **QR**: el sistema genera y valida referencias QR de forma simulada. Valida formato, estado confirmado y duplicidad de referencia, pero no consulta una pasarela bancaria real ni verifica firma, token o comprobante externo.
- **Factura**: la emisión es funcional para demo: registra NIT/CI, razón social, número, código de control y QR fiscal simulado. No reemplaza integración real con SIN ni normativa fiscal productiva.
- **Correo**: el canal de correo queda registrado como evidencia de entrega simulada; no se envía un email real desde servidor SMTP.

## Funcionalidades Sprint 1

Pedidos:

- Crear pedido.
- Modificar pedido.
- Verificar estado de pedido.
- Notificar pedido a cocina.

Pagos:

- Seleccionar método de pago.
- Pago en efectivo y calculo automatico de cambio.

## Funcionalidades Sprint 2

Pedidos:

- Actualizar estado de pedido.
- Consultar historial de pedido.
- Reintentar notificacion a cocina.

Pagos:

- Aplicar promociones y descuentos.
- Emitir comprobante de pago.
- Validar pago QR usando referencia y estado de pasarela.
- Emitir factura.
- Ver historial de ventas y pagos.
- Anular pago con motivo.
- Notificar consumo adicional al cajero.
- Cerrar cuenta de mesa y habilitar cobro.
- Pago delivery contra entrega.
- Registrar incidencia por delivery no pagado.

Productos:

- Catalogo real en base de datos.
- Imagen por producto integrada al catalogo y a las pantallas de pedido.
- Crear producto.
- Editar producto.
- Activar o desactivar producto.
- Usar productos reales al crear o modificar pedidos.

## Rutas principales de la app

Frontend:

- `/pedidos`: listado de pedidos, estado, cocina, historial, cerrar mesa y cobrar.
- `/pedidos/nuevo`: crear pedido.
- `/pedidos/:id/consumo-caja`: agregar consumo adicional de una mesa y enviarlo a caja.
- `/productos`: administrar catalogo de productos.
- `/pagos`: caja, mesas abiertas y pedidos listos para cobro.
- `/pagos/historial`: historial de ventas y pagos.
- `/delivery`: pagos e incidencias delivery.

Backend API:

- `GET /api/health`
- `GET /api/eventos`: canal de eventos en tiempo real para refrescar pedidos, caja, delivery, historial y catalogo sin recargar manualmente.
- `GET /api/productos`
- `POST /api/productos`
- `PUT /api/productos/:id`
- `PATCH /api/productos/:id/estado`
- `GET /api/pedidos`
- `POST /api/pedidos`
- `PUT /api/pedidos/:id`
- `GET /api/pedidos/:id`
- `GET /api/pedidos/:id/estado`
- `PUT /api/pedidos/:id/estado`
- `GET /api/pedidos/:id/historial`
- `POST /api/pedidos/:id/consumo-caja`
- `POST /api/pedidos/:id/notificar-cocina`
- `POST /api/pedidos/:id/reintentar-cocina`
- `POST /api/pedidos/:id/asignar-delivery`
- `POST /api/pagos/efectivo`
- `POST /api/pagos/qr`
- `POST /api/pagos/promociones/validar`
- `GET /api/pagos/:id/comprobante`
- `POST /api/pagos/factura`
- `GET /api/pagos/historial`
- `POST /api/pagos/anular`
- `POST /api/pagos/delivery`
- `POST /api/pagos/delivery/incidencia`

## Notas para mover a otra PC

1. Descomprime el ZIP.
2. Instala dependencias en `backend` y `frontend` con `npm.cmd install`.
3. Inicia backend con `npm.cmd start`.
4. Inicia frontend con `npm.cmd run dev`.
5. Entra a `http://localhost:5173`.
6. Coloca un ID en **Usuario operador**.
7. Empieza creando o revisando productos en `Catalogo`.

## Tiempo real

El backend expone Server-Sent Events en `GET /api/eventos`. El frontend usa ese canal para actualizar automaticamente:

- Listado de pedidos cuando se crea un pedido, cambia estado, cocina marca platos o se cierra una mesa.
- Caja cuando llegan consumos, solicitudes delivery, pagos o pedidos listos para cobro.
- Panel de repartidores cuando caja asigna un pedido o cuando se registra entrega/incidencia.
- Historial del pedido cuando se registra una nueva accion.
- Catalogo cuando se crean, editan, activan o desactivan productos.

## Solucion de problemas

Si PowerShell bloquea `npm`:

```powershell
npm.cmd install
npm.cmd start
```

Si el puerto 3000 esta ocupado:

```powershell
$env:PORT=3100
npm.cmd start
```

Si el frontend no conecta al backend en puerto distinto, ejecuta Vite indicando la API:

```powershell
$env:VITE_API_URL="http://localhost:3100/api"
npm.cmd run dev
```

Si quieres reiniciar la base de datos:

1. Apaga el backend.
2. Borra `backend/src/database.sqlite`.
3. Vuelve a iniciar el backend.

Se recrearan tablas, productos iniciales y promociones iniciales.
