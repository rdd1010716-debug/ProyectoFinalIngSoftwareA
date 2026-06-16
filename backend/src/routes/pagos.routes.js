const express = require('express');
const router = express.Router();
const pagosController = require('../controllers/pagos.controller');

router.post('/seleccionar-metodo', pagosController.seleccionarMetodoPago);
router.post('/promociones/validar', pagosController.validarPromocion);
router.get('/historial', pagosController.obtenerHistorialPagos);
router.post('/efectivo', pagosController.registrarPagoEfectivo);
router.post('/qr', pagosController.validarPagoQR);
router.post('/factura', pagosController.emitirFactura);
router.post('/anular', pagosController.anularPago);
router.post('/delivery', pagosController.pagoContraEntregaDelivery);
router.post('/delivery/entregar', pagosController.confirmarEntregaDelivery);
router.post('/delivery/incidencia', pagosController.registrarIncidenciaDelivery);
router.get('/:id/comprobante', pagosController.obtenerComprobante);

module.exports = router;
