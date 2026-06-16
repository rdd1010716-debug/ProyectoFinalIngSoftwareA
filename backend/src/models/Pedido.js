const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Pedido = sequelize.define('Pedido', {
  codigo: { type: DataTypes.STRING, unique: true, allowNull: false },
  mesa_id: { type: DataTypes.INTEGER, allowNull: true },
  cliente_id: { type: DataTypes.INTEGER, allowNull: true },
  estado: { 
    type: DataTypes.ENUM('REGISTRADO', 'ENVIADO_COCINA', 'EN_PREPARACION', 'LISTO', 'EN_DELIVERY', 'ENTREGADO', 'CERRADO', 'CANCELADO', 'PAGADO', 'INCIDENCIA'),
    defaultValue: 'REGISTRADO' 
  },
  total: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  metodo_pago_seleccionado: {
    type: DataTypes.ENUM('EFECTIVO', 'QR', 'TARJETA'),
    allowNull: true
  },
  cliente_nombre: { type: DataTypes.STRING, allowNull: true },
  cliente_telefono: { type: DataTypes.STRING, allowNull: true },
  delivery_direccion: { type: DataTypes.STRING, allowNull: true },
  delivery_referencia: { type: DataTypes.STRING, allowNull: true },
  delivery_latitud: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
  delivery_longitud: { type: DataTypes.DECIMAL(10, 7), allowNull: true },
  delivery_notas: { type: DataTypes.TEXT, allowNull: true },
  delivery_estado: {
    type: DataTypes.ENUM('NO_APLICA', 'SOLICITADO', 'ASIGNADO', 'EN_RUTA', 'ENTREGADO', 'INCIDENCIA'),
    defaultValue: 'NO_APLICA'
  },
  delivery_asignado_a: { type: DataTypes.INTEGER, allowNull: true },
  qr_referencia: { type: DataTypes.STRING, allowNull: true },
  qr_comprobante_nombre: { type: DataTypes.STRING, allowNull: true },
  qr_comprobante_tipo: { type: DataTypes.STRING, allowNull: true },
  qr_comprobante_data: { type: DataTypes.TEXT, allowNull: true },
  qr_estado: {
    type: DataTypes.ENUM('NO_APLICA', 'PENDIENTE', 'CONFIRMADO'),
    defaultValue: 'NO_APLICA'
  },
  usuario_creacion_id: { type: DataTypes.INTEGER, allowNull: false },
  cerrado: { type: DataTypes.BOOLEAN, defaultValue: false },
  facturado: { type: DataTypes.BOOLEAN, defaultValue: false }
}, {
  timestamps: true,
  createdAt: 'fecha_creacion',
  updatedAt: 'fecha_actualizacion'
});

module.exports = Pedido;
