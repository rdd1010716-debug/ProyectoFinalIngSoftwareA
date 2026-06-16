const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const DetallePedido = sequelize.define('DetallePedido', {
  pedido_id: { type: DataTypes.INTEGER, allowNull: true },
  producto_id: { type: DataTypes.INTEGER, allowNull: false },
  nombre_producto: { type: DataTypes.STRING, allowNull: false },
  cantidad: { type: DataTypes.INTEGER, allowNull: false },
  precio_unitario: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  subtotal: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  requiere_cocina: { type: DataTypes.BOOLEAN, defaultValue: false },
  estado_cocina: {
    type: DataTypes.ENUM('NO_APLICA', 'REGISTRADO', 'ENVIADO_COCINA', 'EN_PREPARACION', 'LISTO', 'ENTREGADO'),
    defaultValue: 'NO_APLICA'
  }
});

module.exports = DetallePedido;
