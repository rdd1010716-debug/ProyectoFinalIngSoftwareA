const express = require('express');
const router = express.Router();
const pedidosController = require('../controllers/pedidos.controller');

router.get('/delivery/pendientes', pedidosController.obtenerPedidosDeliveryPendientes);
router.get('/', pedidosController.obtenerPedidos);
router.post('/delivery-cliente', pedidosController.crearPedidoDeliveryCliente);
router.post('/', pedidosController.crearPedido);
router.put('/detalles/:detalleId/estado-cocina', pedidosController.actualizarEstadoDetalleCocina);
router.put('/:id', pedidosController.modificarPedido);
router.get('/:id/estado', pedidosController.obtenerEstadoPedido);
router.put('/:id/estado', pedidosController.actualizarEstadoPedido);
router.get('/:id', pedidosController.obtenerPedidoPorId);
router.get('/:id/historial', pedidosController.obtenerHistorialPedido);
router.post('/:id/cerrar', pedidosController.cerrarCuentaMesa);
router.post('/:id/consumo-caja', pedidosController.notificarConsumoCaja);
router.post('/:id/validar-qr-delivery', pedidosController.validarQrDelivery);
router.post('/:id/asignar-delivery', pedidosController.asignarPedidoDelivery);
router.post('/:id/notificar-cocina', pedidosController.notificarPedido);
router.post('/:id/reintentar-cocina', pedidosController.reintentarNotificacionPorPedido);
router.post('/cocina/:ordenCocinaId/reintentar', pedidosController.reintentarNotificacion);

module.exports = router;
