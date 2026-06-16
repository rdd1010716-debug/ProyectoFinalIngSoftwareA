const sequelize = require('../config/database');
const Pedido = require('./Pedido');
const DetallePedido = require('./DetallePedido');
const HistorialPedido = require('./HistorialPedido');
const OrdenCocina = require('./OrdenCocina');
const Pago = require('./Pago');
const Factura = require('./Factura');
const AnulacionPago = require('./AnulacionPago');
const Producto = require('./Producto');
const Promocion = require('./Promocion');

const initModels = () => {
  // Relaciones de Pedido
  Pedido.hasMany(DetallePedido, { foreignKey: 'pedido_id', as: 'detalles' });
  DetallePedido.belongsTo(Pedido, { foreignKey: 'pedido_id' });

  Pedido.hasMany(HistorialPedido, { foreignKey: 'pedido_id', as: 'historial' });
  HistorialPedido.belongsTo(Pedido, { foreignKey: 'pedido_id' });

  Pedido.hasOne(OrdenCocina, { foreignKey: 'pedido_id', as: 'orden_cocina' });
  OrdenCocina.belongsTo(Pedido, { foreignKey: 'pedido_id' });

  Pedido.hasMany(Pago, { foreignKey: 'pedido_id', as: 'pagos' });
  Pago.belongsTo(Pedido, { foreignKey: 'pedido_id' });

  // Relaciones de Pago
  Pago.hasOne(Factura, { foreignKey: 'pago_id', as: 'factura' });
  Factura.belongsTo(Pago, { foreignKey: 'pago_id' });
  
  Factura.belongsTo(Pedido, { foreignKey: 'pedido_id' });

  Pago.hasOne(AnulacionPago, { foreignKey: 'pago_id', as: 'anulacion' });
  AnulacionPago.belongsTo(Pago, { foreignKey: 'pago_id' });
};

module.exports = {
  sequelize,
  initModels,
  Pedido,
  DetallePedido,
  HistorialPedido,
  OrdenCocina,
  Pago,
  Factura,
  AnulacionPago,
  Producto,
  Promocion
};
