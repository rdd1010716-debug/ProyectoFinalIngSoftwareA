const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pago = sequelize.define('Pago', {
  pedido_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  metodo_pago: { type: DataTypes.STRING, allowNull: false },
  monto_total: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  monto_recibido: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  cambio: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  estado: { 
    type: DataTypes.ENUM('PENDIENTE', 'CONFIRMADO', 'ANULADO'),
    defaultValue: 'PENDIENTE'
  },
  descuento: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  promocion_aplicada: { type: DataTypes.STRING, allowNull: true },
  referencia_transaccion: { type: DataTypes.STRING, allowNull: true, unique: true },
  fecha_pago: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  usuario_id: { type: DataTypes.INTEGER, allowNull: false }
}, {
  timestamps: true
});

module.exports = Pago;
