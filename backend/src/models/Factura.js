const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Factura = sequelize.define('Factura', {
  nit_ci: { type: DataTypes.STRING, allowNull: false },
  razon_social: { type: DataTypes.STRING, allowNull: false },
  numero_factura: { type: DataTypes.STRING, allowNull: false, unique: true },
  codigo_control: { type: DataTypes.STRING, allowNull: true },
  qr_fiscal: { type: DataTypes.STRING, allowNull: true },
  email_cliente: { type: DataTypes.STRING, allowNull: true },
  canal_entrega: { type: DataTypes.STRING, defaultValue: 'IMPRESION' },
  fecha_emision: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  total: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  estado: { type: DataTypes.STRING, defaultValue: 'VÁLIDA' }
}, {
  timestamps: true
});

module.exports = Factura;
