const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const HistorialPedido = sequelize.define('HistorialPedido', {
  usuario_id: { type: DataTypes.INTEGER, allowNull: false },
  accion: { type: DataTypes.STRING, allowNull: false },
  estado_anterior: { type: DataTypes.STRING, allowNull: true },
  estado_nuevo: { type: DataTypes.STRING, allowNull: true },
  descripcion: { type: DataTypes.STRING, allowNull: true },
  fecha: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  timestamps: false
});

module.exports = HistorialPedido;
