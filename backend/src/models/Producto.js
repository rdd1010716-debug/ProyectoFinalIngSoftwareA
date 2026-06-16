const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Producto = sequelize.define('Producto', {
  nombre: { type: DataTypes.STRING, allowNull: false },
  descripcion: { type: DataTypes.STRING, allowNull: true },
  categoria: {
    type: DataTypes.ENUM('ENTRADA', 'PLATO_FUERTE', 'BEBIDA', 'POSTRE', 'EXTRA'),
    allowNull: false,
    defaultValue: 'PLATO_FUERTE'
  },
  precio: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  imagen_url: { type: DataTypes.STRING(1000), allowNull: true },
  requiere_cocina: { type: DataTypes.BOOLEAN, defaultValue: true },
  activo: { type: DataTypes.BOOLEAN, defaultValue: true }
}, {
  timestamps: true,
  createdAt: 'fecha_creacion',
  updatedAt: 'fecha_actualizacion'
});

module.exports = Producto;
