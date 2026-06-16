const { Op } = require('sequelize');
const { Pago, Pedido, Factura, AnulacionPago, HistorialPedido, Promocion, DetallePedido, sequelize } = require('../models');
const { emitirEvento } = require('../services/realtime');
const {
  ROLES,
  validarPedidoCobrable,
  validarReferenciaQr,
  validarDatosFactura
} = require('../services/businessRules');

const validarPromocionVigente = async (codigoPromocion) => {
  if (!codigoPromocion) return { descuento: 0, codigo: null, porcentaje: 0 };

  const promocion = await Promocion.findOne({ where: { codigo: codigoPromocion, activa: true } });
  if (!promocion) throw new Error('Promoción no válida o inactiva.');

  const hoy = new Date();
  if (hoy < promocion.fecha_inicio || hoy > promocion.fecha_fin) {
    throw new Error('La promocion no esta vigente.');
  }

  return {
    descuento: Number(promocion.descuento_porcentaje) / 100,
    codigo: promocion.codigo,
    porcentaje: Number(promocion.descuento_porcentaje)
  };
};

const calcularTotalConPromocion = async (pedido, codigoPromocion) => {
  const totalOriginal = Number(pedido.total);
  const promocion = await validarPromocionVigente(codigoPromocion);
  const descuentoAplicado = Number((totalOriginal * promocion.descuento).toFixed(2));
  const totalFinal = Number((totalOriginal - descuentoAplicado).toFixed(2));

  return {
    totalOriginal,
    totalFinal,
    descuentoAplicado,
    promocionAplicada: promocion.codigo
  };
};

const asegurarPedidoSinPagoActivo = async (pedidoId, transaction) => {
  const pagoExistente = await Pago.findOne({
    where: {
      pedido_id: pedidoId,
      estado: { [Op.ne]: 'ANULADO' }
    },
    transaction
  });

  if (pagoExistente) {
    throw new Error('El pedido ya tiene un pago registrado. No se permite duplicar pagos.');
  }
};

exports.seleccionarMetodoPago = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pedidoId, metodoPago, usuarioActual } = req.body;
    const metodosValidos = ['EFECTIVO', 'QR', 'TARJETA'];

    if (!pedidoId || !metodoPago || !metodosValidos.includes(metodoPago)) {
      throw new Error('Debe seleccionar un método de pago válido.');
    }
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');

    const pedido = await Pedido.findByPk(pedidoId);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!['LISTO', 'ENTREGADO', 'CERRADO'].includes(pedido.estado)) {
      throw new Error('El pedido debe estar LISTO, ENTREGADO o CERRADO para seleccionar método de pago.');
    }

    pedido.metodo_pago_seleccionado = metodoPago;
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'SELECCION_METODO_PAGO',
      estado_anterior: pedido.estado,
      estado_nuevo: pedido.estado,
      descripcion: `Método de pago seleccionado: ${metodoPago}`
    }, { transaction: t });

    await t.commit();
    emitirEvento('METODO_PAGO_SELECCIONADO', { pedidoId: pedido.id, codigo: pedido.codigo, metodoPago });
    res.json({ message: 'Metodo de pago seleccionado correctamente.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.registrarPagoEfectivo = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pedidoId, montoRecibido, codigoPromocion, usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(pedidoId, { transaction: t });
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    validarPedidoCobrable(pedido, 'EFECTIVO');
    await asegurarPedidoSinPagoActivo(pedido.id, t);

    const { totalFinal, descuentoAplicado, promocionAplicada } = await calcularTotalConPromocion(pedido, codigoPromocion);
    const recibido = Number(montoRecibido);
    if (Number.isNaN(recibido)) throw new Error('Debe ingresar un monto recibido válido.');
    if (recibido < totalFinal) {
      const faltante = Number((totalFinal - recibido).toFixed(2));
      throw new Error(`Monto insuficiente. Faltan Bs. ${faltante.toFixed(2)}; solicite el monto restante al cliente.`);
    }

    const cambio = Number((recibido - totalFinal).toFixed(2));
    const estadoAnterior = pedido.estado;

    const pago = await Pago.create({
      pedido_id: pedido.id,
      metodo_pago: 'EFECTIVO',
      monto_total: totalFinal,
      monto_recibido: recibido,
      cambio,
      estado: 'CONFIRMADO',
      descuento: descuentoAplicado,
      promocion_aplicada: promocionAplicada,
      usuario_id: usuarioActual
    }, { transaction: t });

    pedido.estado = 'PAGADO';
    pedido.metodo_pago_seleccionado = 'EFECTIVO';
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'PAGO_EFECTIVO',
      estado_anterior: estadoAnterior,
      estado_nuevo: 'PAGADO',
      descripcion: `Pago en efectivo confirmado. Cambio: ${cambio}`
    }, { transaction: t });

    await t.commit();
    emitirEvento('PAGO_EFECTIVO_REGISTRADO', { pedidoId: pedido.id, codigo: pedido.codigo, pagoId: pago.id, estado: pedido.estado });
    res.json({ message: 'Pago registrado exitosamente.', pago, cambio });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.validarPagoQR = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pedidoId, transaccionQR, estadoTransaccion, codigoPromocion, usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(pedidoId, { transaction: t });
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    validarPedidoCobrable(pedido, 'QR');
    await asegurarPedidoSinPagoActivo(pedido.id, t);

    const referenciaQr = validarReferenciaQr(transaccionQR);
    const referenciaDuplicada = await Pago.findOne({
      where: { referencia_transaccion: referenciaQr },
      transaction: t
    });
    if (referenciaDuplicada) throw new Error('La referencia QR ya fue usada en otro pago.');

    if (estadoTransaccion !== 'CONFIRMADO') {
      throw new Error(`La transaccion QR no fue confirmada. Estado: ${estadoTransaccion || 'SIN_ESTADO'}`);
    }

    const { totalFinal, descuentoAplicado, promocionAplicada } = await calcularTotalConPromocion(pedido, codigoPromocion);
    const estadoAnterior = pedido.estado;

    const pago = await Pago.create({
      pedido_id: pedido.id,
      metodo_pago: 'QR',
      monto_total: totalFinal,
      monto_recibido: totalFinal,
      cambio: 0,
      estado: 'CONFIRMADO',
      descuento: descuentoAplicado,
      promocion_aplicada: promocionAplicada,
      referencia_transaccion: referenciaQr,
      usuario_id: usuarioActual
    }, { transaction: t });

    pedido.estado = 'PAGADO';
    pedido.metodo_pago_seleccionado = 'QR';
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'PAGO_QR',
      estado_anterior: estadoAnterior,
      estado_nuevo: 'PAGADO',
      descripcion: `Pago QR confirmado contra plataforma autorizada simulada. Ref: ${referenciaQr}`
    }, { transaction: t });

    await t.commit();
    emitirEvento('PAGO_QR_REGISTRADO', { pedidoId: pedido.id, codigo: pedido.codigo, pagoId: pago.id, estado: pedido.estado });
    res.json({ message: 'Pago QR validado exitosamente.', pago });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.emitirFactura = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pagoId, nit_ci, razon_social, email_cliente } = req.body;
    const datosFiscales = validarDatosFactura({ nit_ci, razon_social });
    const email = String(email_cliente || '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Correo electrónico inválido.');
    }

    const pago = await Pago.findByPk(pagoId, { include: ['factura'], transaction: t });
    if (!pago) throw new Error('Pago no encontrado.');
    if (pago.estado !== 'CONFIRMADO') throw new Error('Solo se puede facturar un pago confirmado.');
    if (pago.factura) throw new Error('Este pago ya tiene una factura emitida.');

    const pedido = await Pedido.findByPk(pago.pedido_id, { transaction: t });
    const factura = await Factura.create({
      pago_id: pago.id,
      pedido_id: pedido.id,
      nit_ci: datosFiscales.nit_ci,
      razon_social: datosFiscales.razon_social,
      numero_factura: `F-${Date.now()}`,
      codigo_control: `CC-${Date.now()}-${pago.id}`,
      qr_fiscal: `QR-FISCAL-${pago.id}-${Date.now()}`,
      email_cliente: email || null,
      canal_entrega: email ? 'IMPRESION_Y_CORREO_SIMULADO' : 'IMPRESION',
      total: pago.monto_total
    }, { transaction: t });

    pedido.facturado = true;
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: pago.usuario_id,
      accion: 'FACTURA_EMITIDA',
      estado_anterior: pedido.estado,
      estado_nuevo: pedido.estado,
      descripcion: `Factura ${factura.numero_factura} emitida para NIT/CI ${factura.nit_ci}. Canal: ${factura.canal_entrega}.`
    }, { transaction: t });

    await t.commit();
    emitirEvento('FACTURA_EMITIDA', { pedidoId: pedido.id, codigo: pedido.codigo, facturaId: factura.id });
    res.json({ message: 'Factura emitida correctamente.', factura });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.anularPago = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pagoId, motivo, usuarioActual } = req.body;

    if (!motivo) throw new Error('El motivo de anulación es obligatorio.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    if (![ROLES.CAJERO, ROLES.ADMINISTRADOR].includes(Number(usuarioActual))) {
      throw new Error('Solo cajero autorizado o administrador pueden anular pagos.');
    }

    const pago = await Pago.findByPk(pagoId);
    if (!pago) throw new Error('Pago no encontrado.');
    if (pago.estado === 'ANULADO') throw new Error('El pago ya se encuentra anulado.');

    pago.estado = 'ANULADO';
    await pago.save({ transaction: t });

    await AnulacionPago.create({
      pago_id: pago.id,
      usuario_id: usuarioActual,
      motivo
    }, { transaction: t });

    const pedido = await Pedido.findByPk(pago.pedido_id);
    if (pedido) {
      pedido.estado = 'CANCELADO';
      await pedido.save({ transaction: t });

      await HistorialPedido.create({
        pedido_id: pedido.id,
        usuario_id: usuarioActual,
        accion: 'ANULACION_PAGO',
        estado_nuevo: pedido.estado,
        descripcion: `Pago anulado. Motivo: ${motivo}`
      }, { transaction: t });
    }

    await t.commit();
    emitirEvento('PAGO_ANULADO', { pedidoId: pedido?.id, codigo: pedido?.codigo, pagoId: pago.id, estado: pedido?.estado });
    res.json({ message: 'Pago anulado correctamente. Auditoria registrada.', pago });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.validarPromocion = async (req, res) => {
  try {
    const { codigo } = req.body;
    if (!codigo) throw new Error('Código de promoción requerido.');

    const promocion = await validarPromocionVigente(codigo);
    res.json({
      valida: true,
      porcentaje: promocion.porcentaje,
      codigo: promocion.codigo
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.obtenerComprobante = async (req, res) => {
  try {
    const { id } = req.params;
    const pago = await Pago.findByPk(id, {
      include: [
        {
          model: Pedido,
          include: [{ model: DetallePedido, as: 'detalles' }]
        },
        { model: Factura, as: 'factura' }
      ]
    });

    if (!pago) throw new Error('Pago no encontrado.');
    res.json(pago);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.obtenerHistorialPagos = async (req, res) => {
  try {
    const { fecha_inicio, fecha_fin, metodo_pago } = req.query;
    const where = {};

    if (metodo_pago) where.metodo_pago = metodo_pago;
    if (fecha_inicio && fecha_fin) {
      where.fecha_pago = {
        [Op.between]: [new Date(fecha_inicio), new Date(`${fecha_fin}T23:59:59.999Z`)]
      };
    } else if (fecha_inicio) {
      where.fecha_pago = { [Op.gte]: new Date(fecha_inicio) };
    } else if (fecha_fin) {
      where.fecha_pago = { [Op.lte]: new Date(`${fecha_fin}T23:59:59.999Z`) };
    }

    const pagos = await Pago.findAll({
      where,
      include: [
        { model: Pedido, attributes: ['codigo', 'total', 'estado'] },
        { model: Factura, as: 'factura' }
      ],
      order: [['fecha_pago', 'DESC']]
    });

    res.json(pagos);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.pagoContraEntregaDelivery = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pedidoId, montoRecibido, usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(pedidoId, { transaction: t });
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    if (![ROLES.REPARTIDOR, ROLES.ADMINISTRADOR].includes(Number(usuarioActual))) {
      throw new Error('Solo repartidor o administrador pueden registrar pago contra entrega.');
    }
    if (pedido.estado === 'ENTREGADO' || pedido.estado === 'PAGADO') {
      throw new Error('El pedido ya esta pagado o entregado.');
    }
    await asegurarPedidoSinPagoActivo(pedido.id, t);

    const total = Number(pedido.total);
    const recibido = Number(montoRecibido);
    if (recibido < total) {
      const faltante = Number((total - recibido).toFixed(2));
      throw new Error(`Monto insuficiente. Faltan Bs. ${faltante.toFixed(2)}; solicite el monto restante al cliente.`);
    }

    const cambio = Number((recibido - total).toFixed(2));
    const pago = await Pago.create({
      pedido_id: pedido.id,
      metodo_pago: 'EFECTIVO',
      monto_total: total,
      monto_recibido: recibido,
      cambio,
      estado: 'CONFIRMADO',
      usuario_id: usuarioActual
    }, { transaction: t });

    const estadoAnterior = pedido.estado;
    pedido.estado = 'ENTREGADO';
    pedido.delivery_estado = 'ENTREGADO';
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'PAGO_ENTREGA',
      estado_anterior: estadoAnterior,
      estado_nuevo: 'ENTREGADO',
      descripcion: `Pago contra entrega confirmado. Cambio: ${cambio}`
    }, { transaction: t });

    await t.commit();
    emitirEvento('PAGO_DELIVERY_REGISTRADO', { pedidoId: pedido.id, codigo: pedido.codigo, pagoId: pago.id, estado: pedido.estado, delivery_estado: pedido.delivery_estado });
    res.json({ message: 'Pago delivery registrado exitosamente.', pago, cambio });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.confirmarEntregaDelivery = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pedidoId, usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(pedidoId);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    if (![ROLES.REPARTIDOR, ROLES.ADMINISTRADOR].includes(Number(usuarioActual))) {
      throw new Error('Solo repartidor o administrador pueden confirmar entrega delivery.');
    }
    if (pedido.metodo_pago_seleccionado !== 'QR' || pedido.qr_estado !== 'CONFIRMADO') {
      throw new Error('Solo se puede confirmar entrega sin cobro cuando el QR ya fue validado.');
    }
    if (pedido.estado === 'ENTREGADO') throw new Error('El pedido ya fue entregado.');

    const estadoAnterior = pedido.estado;
    pedido.estado = 'ENTREGADO';
    pedido.delivery_estado = 'ENTREGADO';
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'ENTREGA_DELIVERY_QR',
      estado_anterior: estadoAnterior,
      estado_nuevo: 'ENTREGADO',
      descripcion: 'Pedido delivery entregado con QR previamente validado.'
    }, { transaction: t });

    await t.commit();
    emitirEvento('DELIVERY_ENTREGADO', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado, delivery_estado: pedido.delivery_estado });
    res.json({ message: 'Entrega delivery confirmada.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.registrarIncidenciaDelivery = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { pedidoId, motivo, usuarioActual } = req.body;

    if (!motivo) throw new Error('El motivo de la incidencia es obligatorio.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    if (![ROLES.REPARTIDOR, ROLES.ADMINISTRADOR].includes(Number(usuarioActual))) {
      throw new Error('Solo repartidor o administrador pueden registrar incidencias delivery.');
    }

    const pedido = await Pedido.findByPk(pedidoId);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (pedido.estado === 'PAGADO' || pedido.estado === 'ENTREGADO') {
      throw new Error('No se puede registrar incidencia en un pedido ya entregado o pagado.');
    }

    const estadoAnterior = pedido.estado;
    pedido.estado = 'INCIDENCIA';
    pedido.delivery_estado = 'INCIDENCIA';
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'INCIDENCIA_DELIVERY',
      estado_anterior: estadoAnterior,
      estado_nuevo: 'INCIDENCIA',
      descripcion: `Incidencia de pago en delivery. Motivo: ${motivo}`
    }, { transaction: t });

    await t.commit();
    emitirEvento('INCIDENCIA_DELIVERY_REGISTRADA', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado, delivery_estado: pedido.delivery_estado });
    res.json({ message: 'Incidencia registrada y notificada a caja correctamente.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};
