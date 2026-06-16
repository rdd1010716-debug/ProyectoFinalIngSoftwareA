const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AnulacionPago = sequelize.define('AnulacionPago', {
  usuario_id: { type: DataTypes.INTEGER, allowNull: false },
  motivo: { type: DataTypes.STRING, allowNull: false },
  fecha_anulacion: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, {
  timestamps: true
});

module.exports = AnulacionPago;
