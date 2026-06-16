const { sequelize, initModels, Pedido, DetallePedido, HistorialPedido } = require('./src/models');

const seed = async () => {
  initModels();
  await sequelize.sync();

  // Crear un pedido de Delivery pendiente
  const p1 = await Pedido.create({
    codigo: `PED-DEL-${Date.now()}`,
    mesa_id: null,
    cliente_id: 1,
    estado: 'ENVIADO_COCINA',
    total: 150.50,
    usuario_creacion_id: 1,
  });

  await DetallePedido.create({
    pedido_id: p1.id,
    producto_id: 1,
    nombre_producto: 'Chunos Clásicos',
    cantidad: 2,
    precio_unitario: 50.00,
    subtotal: 100.00,
    requiere_cocina: true
  });
  
  await HistorialPedido.create({
    pedido_id: p1.id,
    usuario_id: 1,
    accion: 'CREACION_PEDIDO',
    estado_nuevo: 'REGISTRADO',
    descripcion: 'Pedido de delivery creado.'
  });

  await HistorialPedido.create({
    pedido_id: p1.id,
    usuario_id: 1,
    accion: 'NOTIFICAR_COCINA',
    estado_anterior: 'REGISTRADO',
    estado_nuevo: 'ENVIADO_COCINA',
    descripcion: 'Orden en preparación.'
  });

  // Crear un pedido de Mesa activo
  const p2 = await Pedido.create({
    codigo: `PED-MESA-${Date.now()}`,
    mesa_id: 5,
    cliente_id: 2,
    estado: 'REGISTRADO',
    total: 320.00,
    usuario_creacion_id: 2,
  });

  await DetallePedido.create({
    pedido_id: p2.id,
    producto_id: 2,
    nombre_producto: 'Pique Macho',
    cantidad: 1,
    precio_unitario: 120.00,
    subtotal: 120.00,
    requiere_cocina: true
  });

  await HistorialPedido.create({
    pedido_id: p2.id,
    usuario_id: 2,
    accion: 'CREACION_PEDIDO',
    estado_nuevo: 'REGISTRADO',
    descripcion: 'Mesa 5 abierta.'
  });

  console.log('¡Datos de prueba insertados exitosamente!');
  process.exit(0);
};

seed().catch(console.error);
