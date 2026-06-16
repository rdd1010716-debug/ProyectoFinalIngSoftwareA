const { Pedido, DetallePedido, HistorialPedido, OrdenCocina, Producto, Pago, sequelize } = require('../models');
const { Op } = require('sequelize');
const { emitirEvento } = require('../services/realtime');
const { ROLES, validarTransicionEstado } = require('../services/businessRules');

const ESTADOS_DETALLE_COCINA = ['EN_PREPARACION', 'LISTO', 'ENTREGADO'];
const ROLES_CREAR_PEDIDO = [ROLES.CAJERO, ROLES.MESERO, ROLES.ADMINISTRADOR];
const ROLES_MODIFICAR_PEDIDO = [ROLES.CAJERO, ROLES.ADMINISTRADOR];
const ROLES_NOTIFICAR_COCINA = [ROLES.CAJERO, ROLES.ADMINISTRADOR];

const validarRolOperativo = (usuarioActual, rolesPermitidos, mensaje) => {
  if (!rolesPermitidos.includes(Number(usuarioActual))) {
    throw new Error(mensaje);
  }
};

const DATOS_QR_MAX_LENGTH = 4 * 1024 * 1024;

const validarComprobanteQr = ({ qr_comprobante_nombre, qr_comprobante_tipo, qr_comprobante_data } = {}) => {
  const data = String(qr_comprobante_data || '').trim();
  if (!data) {
    throw new Error('Debe adjuntar el comprobante local del pago QR para revision de caja.');
  }
  if (data.length > DATOS_QR_MAX_LENGTH) {
    throw new Error('El comprobante QR es demasiado grande. Use una imagen o PDF menor a 3 MB.');
  }
  if (!/^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,/i.test(data)) {
    throw new Error('El comprobante QR debe ser una imagen o PDF local valido.');
  }
  return {
    qr_comprobante_nombre: String(qr_comprobante_nombre || 'comprobante-qr').slice(0, 255),
    qr_comprobante_tipo: String(qr_comprobante_tipo || '').slice(0, 255),
    qr_comprobante_data: data
  };
};

const enviarPedidoACocinaInterno = async (pedido, usuarioActual, transaction, descripcionExtra = '') => {
  await DetallePedido.update(
    { estado_cocina: 'ENVIADO_COCINA' },
    {
      where: {
        pedido_id: pedido.id,
        requiere_cocina: true,
        estado_cocina: { [Op.in]: ['REGISTRADO', 'ENVIADO_COCINA'] }
      },
      transaction
    }
  );

  let orden = await OrdenCocina.findOne({ where: { pedido_id: pedido.id }, transaction });
  if (orden) {
    orden.estado_envio = 'ENVIADA';
    orden.fecha_envio = new Date();
    orden.intentos += 1;
    await orden.save({ transaction });
  } else {
    orden = await OrdenCocina.create({
      pedido_id: pedido.id,
      estado_envio: 'ENVIADA',
      fecha_envio: new Date(),
      intentos: 1
    }, { transaction });
  }

  const estadoAnterior = pedido.estado;
  pedido.estado = 'ENVIADO_COCINA';
  await pedido.save({ transaction });

  await HistorialPedido.create({
    pedido_id: pedido.id,
    usuario_id: usuarioActual,
    accion: 'NOTIFICAR_COCINA',
    estado_anterior: estadoAnterior,
    estado_nuevo: 'ENVIADO_COCINA',
    descripcion: descripcionExtra || 'Orden enviada a cocina.'
  }, { transaction });

  return orden;
};

const recalcularEstadoPedidoPorDetalles = async (pedido, transaction) => {
  const detallesCocina = await DetallePedido.findAll({
    where: { pedido_id: pedido.id, requiere_cocina: true },
    transaction
  });

  if (detallesCocina.length === 0) return pedido.estado;

  const todosListos = detallesCocina.every(detalle => ['LISTO', 'ENTREGADO'].includes(detalle.estado_cocina));
  const todosEntregados = detallesCocina.every(detalle => detalle.estado_cocina === 'ENTREGADO');
  const algunoPreparando = detallesCocina.some(detalle => detalle.estado_cocina === 'EN_PREPARACION');
  const algunoEnviado = detallesCocina.some(detalle => ['REGISTRADO', 'ENVIADO_COCINA'].includes(detalle.estado_cocina));

  if (todosEntregados) return 'ENTREGADO';
  if (todosListos) return 'LISTO';
  if (algunoPreparando) return 'EN_PREPARACION';
  if (algunoEnviado) return 'ENVIADO_COCINA';
  return pedido.estado;
};

const construirDetallesPedido = (productos) => {
  let totalCalculado = 0;
  const detalles = productos.map(p => {
    if (p.cantidad <= 0) throw new Error('Las cantidades deben ser mayores a cero.');
    const subtotal = Number((p.cantidad * p.precio_unitario).toFixed(2));
    totalCalculado += subtotal;
    return {
      producto_id: p.producto_id,
      nombre_producto: p.nombre_producto,
      cantidad: p.cantidad,
      precio_unitario: p.precio_unitario,
      subtotal,
      requiere_cocina: p.requiere_cocina,
      estado_cocina: p.requiere_cocina ? 'REGISTRADO' : 'NO_APLICA'
    };
  });

  return { detalles, totalCalculado: Number(totalCalculado.toFixed(2)) };
};

// HU-PED-00 - Crear pedido
exports.crearPedido = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { mesa_id, cliente_id, productos, usuarioActual } = req.body;

    if (!productos || productos.length === 0) {
      return res.status(400).json({ error: 'El pedido debe tener al menos un producto.' });
    }

    if (!usuarioActual) {
      return res.status(400).json({ error: 'Usuario no autenticado.' });
    }
    validarRolOperativo(usuarioActual, ROLES_CREAR_PEDIDO, 'Solo cajero, mesero o administrador pueden crear pedidos de mesa.');

    const { detalles, totalCalculado } = construirDetallesPedido(productos);

    const codigoUnico = `PED-${Date.now()}`;

    const pedido = await Pedido.create({
      codigo: codigoUnico,
      mesa_id,
      cliente_id,
      estado: 'REGISTRADO',
      total: totalCalculado,
      usuario_creacion_id: usuarioActual
    }, { transaction: t });

    for (const det of detalles) {
      await DetallePedido.create({
        ...det,
        pedido_id: pedido.id
      }, { transaction: t });
    }

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'CREACION_PEDIDO',
      estado_nuevo: 'REGISTRADO',
      descripcion: 'Pedido creado exitosamente.'
    }, { transaction: t });

    await t.commit();
    emitirEvento('PEDIDO_CREADO', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado });
    res.status(201).json({ message: 'Pedido creado', pedido });

  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// Pedido delivery creado por usuario general
exports.crearPedidoDeliveryCliente = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const {
      cliente_nombre,
      cliente_telefono,
      delivery_direccion,
      delivery_referencia,
      delivery_latitud,
      delivery_longitud,
      delivery_notas,
      metodoPago,
      qr_referencia,
      qr_comprobante_nombre,
      qr_comprobante_tipo,
      qr_comprobante_data,
      productos,
      usuarioActual
    } = req.body;

    if (!cliente_nombre || !cliente_telefono || !delivery_direccion) {
      throw new Error('Nombre, teléfono y dirección son obligatorios.');
    }
    if (delivery_latitud === undefined || delivery_longitud === undefined) {
      throw new Error('Debe enviar ubicación GPS del cliente.');
    }
    if (!['EFECTIVO', 'QR'].includes(metodoPago)) {
      throw new Error('El método de pago debe ser EFECTIVO o QR.');
    }
    if (!productos || productos.length === 0) {
      throw new Error('El pedido debe tener al menos un producto.');
    }
    if (!usuarioActual) throw new Error('Usuario no autenticado.');

    const { detalles, totalCalculado } = construirDetallesPedido(productos);
    const referenciaQr = metodoPago === 'QR' ? (qr_referencia || `QR-DEL-${Date.now()}`) : null;
    const comprobanteQr = metodoPago === 'QR'
      ? validarComprobanteQr({ qr_comprobante_nombre, qr_comprobante_tipo, qr_comprobante_data })
      : {};

    const pedido = await Pedido.create({
      codigo: `DEL-${Date.now()}`,
      mesa_id: null,
      cliente_id: null,
      estado: 'REGISTRADO',
      total: totalCalculado,
      metodo_pago_seleccionado: metodoPago,
      cliente_nombre,
      cliente_telefono,
      delivery_direccion,
      delivery_referencia,
      delivery_latitud,
      delivery_longitud,
      delivery_notas,
      delivery_estado: 'SOLICITADO',
      qr_referencia: referenciaQr,
      ...comprobanteQr,
      qr_estado: metodoPago === 'QR' ? 'PENDIENTE' : 'NO_APLICA',
      usuario_creacion_id: usuarioActual
    }, { transaction: t });

    for (const det of detalles) {
      await DetallePedido.create({ ...det, pedido_id: pedido.id }, { transaction: t });
    }

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'SOLICITUD_DELIVERY_CLIENTE',
      estado_nuevo: 'REGISTRADO',
      descripcion: `Pedido delivery creado por ${cliente_nombre}. Pago: ${metodoPago}.`
    }, { transaction: t });

    await t.commit();
    emitirEvento('PEDIDO_DELIVERY_CREADO', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado });
    res.status(201).json({ message: 'Pedido delivery enviado a caja.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// HU-PED-01 - Modificar pedido
exports.modificarPedido = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { productos, usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(id);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    validarRolOperativo(usuarioActual, ROLES_MODIFICAR_PEDIDO, 'Solo cajero autorizado o administrador pueden modificar pedidos.');

    if (pedido.estado !== 'REGISTRADO') {
      throw new Error('Solo se puede modificar un pedido mientras se mantiene en estado REGISTRADO.');
    }
    if (pedido.cerrado || pedido.facturado) {
      throw new Error('No se puede modificar un pedido cerrado o facturado.');
    }

    if (!productos || productos.length === 0) {
      throw new Error('El pedido no puede quedar vacío.');
    }

    // Borrar detalles anteriores y recalcular
    await DetallePedido.destroy({ where: { pedido_id: pedido.id }, transaction: t });

    let totalCalculado = 0;
    for (const p of productos) {
      if (p.cantidad <= 0) throw new Error('Las cantidades deben ser mayores a cero.');
      const subtotal = p.cantidad * p.precio_unitario;
      totalCalculado += subtotal;
      await DetallePedido.create({
        pedido_id: pedido.id,
        producto_id: p.producto_id,
        nombre_producto: p.nombre_producto,
        cantidad: p.cantidad,
        precio_unitario: p.precio_unitario,
        subtotal: subtotal,
        requiere_cocina: p.requiere_cocina,
        estado_cocina: p.requiere_cocina ? 'REGISTRADO' : 'NO_APLICA'
      }, { transaction: t });
    }

    pedido.total = totalCalculado;
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'MODIFICACION_PEDIDO',
      estado_anterior: pedido.estado,
      estado_nuevo: pedido.estado,
      descripcion: 'Detalle de pedido modificado.'
    }, { transaction: t });

    await t.commit();
    emitirEvento('PEDIDO_MODIFICADO', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado });
    res.json({ message: 'Pedido modificado exitosamente.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// HU-PAG-09 - Notificar consumo al cajero
exports.notificarConsumoCaja = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { productos, usuarioActual } = req.body;

    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    if (!productos || productos.length === 0) {
      throw new Error('Debe enviar al menos un producto de consumo.');
    }

    const pedido = await Pedido.findByPk(id);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!pedido.mesa_id) throw new Error('Solo se puede notificar consumo de pedidos asociados a una mesa.');
    if (pedido.cerrado || pedido.facturado || ['PAGADO', 'CANCELADO', 'CERRADO'].includes(pedido.estado)) {
      throw new Error('No se puede agregar consumo a una cuenta cerrada, pagada, cancelada o facturada.');
    }

    const totalAnterior = Number(pedido.total);
    let consumoAgregado = 0;
    const resumen = [];
    let requiereEnvioCocina = false;

    for (const item of productos) {
      const cantidad = Number(item.cantidad);
      if (!item.producto_id || !Number.isInteger(cantidad) || cantidad <= 0) {
        throw new Error('Cada consumo debe incluir producto_id y cantidad mayor a cero.');
      }

      const producto = await Producto.findByPk(item.producto_id);
      if (!producto || !producto.activo) {
        throw new Error(`Producto ${item.producto_id} no encontrado o inactivo.`);
      }

      const precio = Number(producto.precio);
      const subtotalNuevo = Number((precio * cantidad).toFixed(2));
      consumoAgregado += subtotalNuevo;

      if (producto.requiere_cocina) requiereEnvioCocina = true;

      await DetallePedido.create({
        pedido_id: pedido.id,
        producto_id: producto.id,
        nombre_producto: producto.nombre,
        cantidad,
        precio_unitario: precio,
        subtotal: subtotalNuevo,
        requiere_cocina: producto.requiere_cocina,
        estado_cocina: producto.requiere_cocina ? 'ENVIADO_COCINA' : 'NO_APLICA'
      }, { transaction: t });

      resumen.push(`${cantidad} x ${producto.nombre}`);
    }

    const detalles = await DetallePedido.findAll({ where: { pedido_id: pedido.id }, transaction: t });
    const totalActual = detalles.reduce((sum, detalle) => sum + Number(detalle.subtotal), 0);
    const estadoAnterior = pedido.estado;
    pedido.total = Number(totalActual.toFixed(2));

    if (requiereEnvioCocina) {
      pedido.estado = 'ENVIADO_COCINA';

      const ordenExistente = await OrdenCocina.findOne({ where: { pedido_id: pedido.id }, transaction: t });
      if (ordenExistente) {
        ordenExistente.estado_envio = 'ENVIADA';
        ordenExistente.fecha_envio = new Date();
        ordenExistente.intentos += 1;
        await ordenExistente.save({ transaction: t });
      } else {
        await OrdenCocina.create({
          pedido_id: pedido.id,
          estado_envio: 'ENVIADA',
          fecha_envio: new Date(),
          intentos: 1
        }, { transaction: t });
      }
    }

    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'CONSUMO_ENVIADO_CAJA',
      estado_anterior: estadoAnterior,
      estado_nuevo: pedido.estado,
      descripcion: `Consumo adicional enviado a caja: ${resumen.join(', ')}. ${requiereEnvioCocina ? 'Incluye productos que requieren cocina.' : 'No requiere cocina.'} Total anterior: ${totalAnterior.toFixed(2)}, total actual: ${Number(pedido.total).toFixed(2)}.`
    }, { transaction: t });

    await t.commit();
    emitirEvento('CONSUMO_CAJA_AGREGADO', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado, total: pedido.total });
    res.json({
      message: 'Consumo enviado al cajero correctamente.',
      pedido,
      consumoAgregado: Number(consumoAgregado.toFixed(2)),
      totalAnterior,
      totalActual: Number(pedido.total)
    });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// HU-PED-02 - Verificar estado de pedido
exports.obtenerEstadoPedido = async (req, res) => {
  try {
    const { id } = req.params;
    const pedido = await Pedido.findByPk(id, {
      attributes: ['id', 'codigo', 'mesa_id', 'estado', 'fecha_actualizacion', 'total', 'cerrado', 'facturado', 'metodo_pago_seleccionado', 'cliente_nombre', 'cliente_telefono', 'delivery_direccion', 'delivery_referencia', 'delivery_latitud', 'delivery_longitud', 'delivery_notas', 'delivery_estado', 'delivery_asignado_a', 'qr_referencia', 'qr_comprobante_nombre', 'qr_comprobante_tipo', 'qr_comprobante_data', 'qr_estado']
    });

    if (!pedido) return res.status(404).json({ message: 'Pedido no encontrado.' });

    res.json(pedido);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.validarQrDelivery = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { usuarioActual } = req.body;

    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');

    const pedido = await Pedido.findByPk(id);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (pedido.mesa_id) throw new Error('Solo aplica a pedidos delivery.');
    if (pedido.metodo_pago_seleccionado !== 'QR') throw new Error('El pedido no fue seleccionado para pago QR.');
    if (!pedido.qr_comprobante_data) throw new Error('No se puede validar QR sin comprobante adjunto del cliente.');

    const estadoAnterior = pedido.estado;
    pedido.qr_estado = 'CONFIRMADO';
    await pedido.save({ transaction: t });

    const pagoExistente = await Pago.findOne({ where: { pedido_id: pedido.id }, transaction: t });
    if (!pagoExistente) {
      await Pago.create({
        pedido_id: pedido.id,
        metodo_pago: 'QR',
        monto_total: pedido.total,
        monto_recibido: pedido.total,
        cambio: 0,
        estado: 'CONFIRMADO',
        referencia_transaccion: pedido.qr_referencia,
        usuario_id: usuarioActual
      }, { transaction: t });
    }

    const requiereCocina = await DetallePedido.count({ where: { pedido_id: pedido.id, requiere_cocina: true }, transaction: t });
    if (requiereCocina > 0 && pedido.estado === 'REGISTRADO') {
      await enviarPedidoACocinaInterno(
        pedido,
        usuarioActual,
        t,
        `QR delivery validado por caja. Comprobante: ${pedido.qr_comprobante_nombre || 'adjunto'}. Pedido enviado a cocina.`
      );
    } else if (requiereCocina === 0 && pedido.estado === 'REGISTRADO') {
      pedido.estado = 'LISTO';
      await pedido.save({ transaction: t });
    }

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'QR_DELIVERY_VALIDADO',
      estado_anterior: estadoAnterior,
      estado_nuevo: pedido.estado,
      descripcion: `QR delivery confirmado. Referencia: ${pedido.qr_referencia}. Comprobante: ${pedido.qr_comprobante_nombre || 'adjunto'}.`
    }, { transaction: t });

    await t.commit();
    emitirEvento('QR_DELIVERY_VALIDADO', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado, qr_estado: pedido.qr_estado });
    res.json({ message: 'QR delivery validado correctamente.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

exports.asignarPedidoDelivery = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { usuarioActual, repartidorId } = req.body;

    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');

    const pedido = await Pedido.findByPk(id);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (pedido.mesa_id) throw new Error('Solo se puede asignar a delivery un pedido sin mesa.');
    if (![ROLES.CAJERO, ROLES.ADMINISTRADOR, ROLES.DESPACHADOR].includes(Number(usuarioActual))) {
      throw new Error('Solo caja, administrador o despachador pueden enviar pedidos al panel de delivery.');
    }
    if (pedido.estado !== 'LISTO') {
      throw new Error('El pedido delivery debe estar LISTO antes de enviarlo al repartidor.');
    }
    if (pedido.delivery_estado === 'ASIGNADO') {
      throw new Error('El pedido ya fue enviado al panel del repartidor.');
    }
    if (['PAGADO', 'CANCELADO', 'ENTREGADO', 'INCIDENCIA'].includes(pedido.estado)) {
      throw new Error('No se puede asignar un pedido finalizado o con incidencia.');
    }
    if (pedido.metodo_pago_seleccionado === 'QR' && pedido.qr_estado !== 'CONFIRMADO') {
      throw new Error('Debe validar el QR antes de asignar el pedido a delivery.');
    }

    const estadoAnterior = pedido.estado;
    pedido.estado = 'EN_DELIVERY';
    pedido.delivery_estado = 'ASIGNADO';
    pedido.delivery_asignado_a = repartidorId || 4;
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'ASIGNADO_DELIVERY',
      estado_anterior: estadoAnterior,
      estado_nuevo: 'EN_DELIVERY',
      descripcion: `Pedido asignado al repartidor #${pedido.delivery_asignado_a}.`
    }, { transaction: t });

    await t.commit();
    emitirEvento('DELIVERY_ASIGNADO', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado, delivery_estado: pedido.delivery_estado });
    res.json({ message: 'Pedido enviado a delivery.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// Obtener un pedido con su detalle
exports.obtenerPedidoPorId = async (req, res) => {
  try {
    const { id } = req.params;
    const pedido = await Pedido.findByPk(id, {
      include: [
        { model: DetallePedido, as: 'detalles' },
        { model: OrdenCocina, as: 'orden_cocina' }
      ]
    });

    if (!pedido) return res.status(404).json({ message: 'Pedido no encontrado.' });

    res.json(pedido);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Obtener todos los pedidos
exports.obtenerPedidos = async (req, res) => {
  try {
    const pedidos = await Pedido.findAll({
      include: [
        {
          model: DetallePedido,
          as: 'detalles',
          attributes: ['id', 'producto_id', 'nombre_producto', 'cantidad', 'precio_unitario', 'subtotal', 'requiere_cocina', 'estado_cocina']
        }
      ],
      order: [
        ['fecha_creacion', 'DESC'],
        [{ model: DetallePedido, as: 'detalles' }, 'id', 'ASC']
      ]
    });
    res.json(pedidos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.actualizarEstadoDetalleCocina = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { detalleId } = req.params;
    const { nuevoEstado, usuarioActual } = req.body;

    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    if (!ESTADOS_DETALLE_COCINA.includes(nuevoEstado)) {
      throw new Error('Estado de detalle no válido para cocina.');
    }

    const detalle = await DetallePedido.findByPk(detalleId, { transaction: t });
    if (!detalle) throw new Error('Detalle de pedido no encontrado.');
    if (!detalle.requiere_cocina) throw new Error('Este producto no requiere cocina.');

    const pedido = await Pedido.findByPk(detalle.pedido_id, { transaction: t });
    if (!pedido) throw new Error('Pedido no encontrado para el detalle.');
    const detallesPedido = await DetallePedido.findAll({ where: { pedido_id: pedido.id }, transaction: t });
    const hayCocinaPendiente = detallesPedido.some(item =>
      item.requiere_cocina && !['LISTO', 'ENTREGADO'].includes(item.estado_cocina)
    );
    if (['CANCELADO', 'PAGADO', 'CERRADO', 'INCIDENCIA'].includes(pedido.estado) || (pedido.estado === 'ENTREGADO' && !hayCocinaPendiente)) {
      throw new Error('No se puede actualizar cocina de un pedido finalizado.');
    }

    const estadoDetalleAnterior = detalle.estado_cocina;
    const estadoPedidoAnterior = pedido.estado;
    detalle.estado_cocina = nuevoEstado;
    await detalle.save({ transaction: t });

    pedido.estado = await recalcularEstadoPedidoPorDetalles(pedido, t);
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'CAMBIO_ESTADO_DETALLE_COCINA',
      estado_anterior: estadoPedidoAnterior,
      estado_nuevo: pedido.estado,
      descripcion: `${detalle.nombre_producto}: ${estadoDetalleAnterior} -> ${nuevoEstado}.`
    }, { transaction: t });

    await t.commit();
    emitirEvento('DETALLE_COCINA_ACTUALIZADO', {
      pedidoId: pedido.id,
      detalleId: detalle.id,
      codigo: pedido.codigo,
      estado: pedido.estado,
      estadoDetalle: detalle.estado_cocina
    });
    res.json({ message: 'Estado de item actualizado por cocina.', pedido, detalle });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// HU-PED-04 - Actualizar estado del pedido
exports.actualizarEstadoPedido = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { nuevoEstado, usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(id);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!nuevoEstado) throw new Error('Debe indicar el nuevo estado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    validarTransicionEstado(pedido, nuevoEstado, usuarioActual);

    const estadoAnterior = pedido.estado;
    pedido.estado = nuevoEstado;
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'CAMBIO_ESTADO',
      estado_anterior: estadoAnterior,
      estado_nuevo: nuevoEstado,
      descripcion: `Estado actualizado a ${nuevoEstado}.`
    }, { transaction: t });

    await t.commit();
    emitirEvento('PEDIDO_ESTADO_ACTUALIZADO', { pedidoId: pedido.id, codigo: pedido.codigo, estadoAnterior, estado: pedido.estado });
    res.json({ message: 'Estado actualizado correctamente.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// HU-PED-03 - Notificar pedido a cocina
exports.notificarPedido = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(id, { include: ['detalles'], transaction: t });
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    validarRolOperativo(usuarioActual, ROLES_NOTIFICAR_COCINA, 'Solo cajero autorizado o administrador pueden notificar pedidos a cocina.');
    if (!pedido.mesa_id && pedido.metodo_pago_seleccionado === 'QR' && pedido.qr_estado !== 'CONFIRMADO') {
      throw new Error('Caja debe validar el QR y revisar el comprobante antes de enviar el delivery a cocina.');
    }

    const requiereCocina = pedido.detalles.some(d => d.requiere_cocina);
    if (!requiereCocina) {
      const estadoAnterior = pedido.estado;
      if (pedido.estado === 'REGISTRADO') {
        pedido.estado = 'LISTO';
        await pedido.save({ transaction: t });
        await HistorialPedido.create({
          pedido_id: pedido.id,
          usuario_id: usuarioActual,
          accion: 'PEDIDO_LISTO_SIN_COCINA',
          estado_anterior: estadoAnterior,
          estado_nuevo: 'LISTO',
          descripcion: 'Pedido sin productos de cocina marcado como listo.'
        }, { transaction: t });
      }
      await t.commit();
      emitirEvento('PEDIDO_NOTIFICADO_COCINA', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado });
      return res.json({ message: 'El pedido no requiere preparación en cocina.', pedido });
    }

    const orden = await enviarPedidoACocinaInterno(pedido, usuarioActual, t);

    await t.commit();
    emitirEvento('PEDIDO_NOTIFICADO_COCINA', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado });
    res.json({ message: 'Pedido notificado a cocina.', orden });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// HU-PED-06 - Reintentar notificación a cocina
exports.reintentarNotificacion = async (req, res) => {
  try {
    const { ordenCocinaId } = req.params;
    const orden = await OrdenCocina.findByPk(ordenCocinaId);
    
    if (!orden) throw new Error('Orden de cocina no encontrada.');
    if (orden.estado_envio === 'RECIBIDA') throw new Error('La orden ya fue recibida por cocina.');

    orden.intentos += 1;
    orden.estado_envio = 'ENVIADA';
    orden.fecha_envio = new Date();
    await orden.save();

    emitirEvento('COCINA_NOTIFICACION_REINTENTADA', { ordenCocinaId: orden.id, pedidoId: orden.pedido_id, intentos: orden.intentos });
    res.json({ message: 'Notificación reintentada con éxito.', orden });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// HU-PED-06 - Reintentar notificacion a cocina desde pedido
exports.reintentarNotificacionPorPedido = async (req, res) => {
  try {
    const { id } = req.params;
    const { usuarioActual } = req.body;

    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    validarRolOperativo(usuarioActual, ROLES_NOTIFICAR_COCINA, 'Solo cajero autorizado o administrador pueden reintentar notificaciones a cocina.');

    const pedido = await Pedido.findByPk(id);
    if (!pedido) throw new Error('Pedido no encontrado.');

    const orden = await OrdenCocina.findOne({ where: { pedido_id: pedido.id } });
    if (!orden) throw new Error('El pedido aun no tiene orden de cocina para reintentar.');
    if (orden.estado_envio === 'RECIBIDA') throw new Error('La orden ya fue recibida por cocina.');

    orden.intentos += 1;
    orden.estado_envio = 'ENVIADA';
    orden.fecha_envio = new Date();
    await orden.save();

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'REINTENTO_COCINA',
      estado_anterior: pedido.estado,
      estado_nuevo: pedido.estado,
      descripcion: `Reintento de notificacion a cocina. Intento ${orden.intentos}.`
    });

    emitirEvento('COCINA_NOTIFICACION_REINTENTADA', { pedidoId: pedido.id, codigo: pedido.codigo, ordenCocinaId: orden.id, intentos: orden.intentos });
    res.json({ message: 'Notificacion a cocina reintentada con exito.', orden });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// HU-PED-05 - Consultar historial de pedido
exports.obtenerHistorialPedido = async (req, res) => {
  try {
    const { id } = req.params;
    const historial = await HistorialPedido.findAll({
      where: { pedido_id: id },
      order: [['fecha', 'ASC']]
    });
    res.json(historial);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// HU-PAG-10 - Cerrar cuenta de mesa
exports.cerrarCuentaMesa = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { usuarioActual } = req.body;

    const pedido = await Pedido.findByPk(id);
    if (!pedido) throw new Error('Pedido no encontrado.');
    if (!usuarioActual) throw new Error('Debe indicar el usuario operador.');
    if (pedido.cerrado) throw new Error('La cuenta ya está cerrada.');
    if (['PAGADO', 'CANCELADO'].includes(pedido.estado)) throw new Error('No se puede cerrar una cuenta pagada o cancelada.');

    // Recalcular el total por seguridad
    const detalles = await DetallePedido.findAll({ where: { pedido_id: pedido.id } });
    const totalReal = detalles.reduce((sum, d) => sum + parseFloat(d.subtotal), 0);

    const estadoAnterior = pedido.estado;
    pedido.total = totalReal;
    pedido.cerrado = true;
    pedido.estado = 'CERRADO';
    await pedido.save({ transaction: t });

    await HistorialPedido.create({
      pedido_id: pedido.id,
      usuario_id: usuarioActual,
      accion: 'CIERRE_CUENTA',
      estado_anterior: estadoAnterior,
      estado_nuevo: 'CERRADO',
      descripcion: `Cuenta cerrada. Total a pagar: ${totalReal}`
    }, { transaction: t });

    await t.commit();
    emitirEvento('CIERRE_CUENTA_MESA', { pedidoId: pedido.id, codigo: pedido.codigo, estado: pedido.estado, total: pedido.total });
    res.json({ message: 'Cuenta de mesa cerrada correctamente.', pedido });
  } catch (error) {
    await t.rollback();
    res.status(400).json({ error: error.message });
  }
};

// Obtener pedidos pendientes de pago para delivery (HU-PAG-11)
exports.obtenerPedidosDeliveryPendientes = async (req, res) => {
  try {
    const pedidos = await Pedido.findAll({
      where: {
        mesa_id: null,
        estado: 'EN_DELIVERY',
        delivery_estado: {
          [Op.in]: ['ASIGNADO', 'EN_RUTA']
        }
      },
      order: [['fecha_creacion', 'DESC']]
    });
    res.json(pedidos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
