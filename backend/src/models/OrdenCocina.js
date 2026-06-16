const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const OrdenCocina = sequelize.define('OrdenCocina', {
  estado_envio: { 
    type: DataTypes.ENUM('PENDIENTE', 'ENVIADA', 'RECIBIDA', 'ERROR'),
    defaultValue: 'PENDIENTE'
  },
  fecha_envio: { type: DataTypes.DATE, allowNull: true },
  fecha_recepcion: { type: DataTypes.DATE, allowNull: true },
  intentos: { type: DataTypes.INTEGER, defaultValue: 0 },
  ultimo_error: { type: DataTypes.STRING, allowNull: true }
}, {
  timestamps: true
});

module.exports = OrdenCocina;
