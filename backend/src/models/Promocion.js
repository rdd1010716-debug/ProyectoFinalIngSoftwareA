const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Promocion = sequelize.define('Promocion', {
  codigo: { type: DataTypes.STRING, allowNull: false, unique: true },
  descripcion: { type: DataTypes.STRING, allowNull: true },
  descuento_porcentaje: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
  fecha_inicio: { type: DataTypes.DATE, allowNull: false },
  fecha_fin: { type: DataTypes.DATE, allowNull: false },
  activa: { type: DataTypes.BOOLEAN, defaultValue: true }
}, {
  timestamps: true
});

module.exports = Promocion;
