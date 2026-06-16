const express = require('express');
const cors = require('cors');
const { QueryTypes } = require('sequelize');
const sequelize = require('./config/database');
const { initModels, Producto, Promocion } = require('./models');
const { realtimeHandler, iniciarHeartbeatTiempoReal } = require('./services/realtime');

const pedidosRoutes = require('./routes/pedidos.routes');
const pagosRoutes = require('./routes/pagos.routes');
const productosRoutes = require('./routes/productos.routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.use('/api/pedidos', pedidosRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api/productos', productosRoutes);
app.get('/api/eventos', realtimeHandler);

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'API is running' });
});

async function ensureProductoImagenColumn() {
  const columns = await sequelize.query('PRAGMA table_info(Productos)', { type: QueryTypes.SELECT });
  const hasImagenUrl = columns.some(column => column.name === 'imagen_url');
  if (!hasImagenUrl) {
    await sequelize.query('ALTER TABLE Productos ADD COLUMN imagen_url VARCHAR(1000)');
  }
}

async function ensureOperationalColumns() {
  const pagosColumns = await sequelize.query('PRAGMA table_info(Pagos)', { type: QueryTypes.SELECT });
  const hasPagoColumn = (name) => pagosColumns.some(column => column.name === name);
  if (!hasPagoColumn('referencia_transaccion')) {
    await sequelize.query('ALTER TABLE Pagos ADD COLUMN referencia_transaccion VARCHAR(255)');
  }

  const facturasColumns = await sequelize.query('PRAGMA table_info(Facturas)', { type: QueryTypes.SELECT });
  const hasFacturaColumn = (name) => facturasColumns.some(column => column.name === name);
  if (!hasFacturaColumn('qr_fiscal')) {
    await sequelize.query('ALTER TABLE Facturas ADD COLUMN qr_fiscal VARCHAR(255)');
  }
  if (!hasFacturaColumn('email_cliente')) {
    await sequelize.query('ALTER TABLE Facturas ADD COLUMN email_cliente VARCHAR(255)');
  }
  if (!hasFacturaColumn('canal_entrega')) {
    await sequelize.query("ALTER TABLE Facturas ADD COLUMN canal_entrega VARCHAR(255) DEFAULT 'IMPRESION'");
  }

  const pedidosColumns = await sequelize.query('PRAGMA table_info(Pedidos)', { type: QueryTypes.SELECT });
  const hasPedidoColumn = (name) => pedidosColumns.some(column => column.name === name);
  if (!hasPedidoColumn('qr_comprobante_nombre')) {
    await sequelize.query('ALTER TABLE Pedidos ADD COLUMN qr_comprobante_nombre VARCHAR(255)');
  }
  if (!hasPedidoColumn('qr_comprobante_tipo')) {
    await sequelize.query('ALTER TABLE Pedidos ADD COLUMN qr_comprobante_tipo VARCHAR(255)');
  }
  if (!hasPedidoColumn('qr_comprobante_data')) {
    await sequelize.query('ALTER TABLE Pedidos ADD COLUMN qr_comprobante_data TEXT');
  }
}

async function seedProductosIniciales() {
  const totalProductos = await Producto.count();
  if (totalProductos > 0) return;

  const img = (file) => `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=900`;

  await Producto.bulkCreate([
    { nombre: 'Sopa de mani', descripcion: 'Sopa tradicional con papa, fideo y carne.', categoria: 'ENTRADA', precio: 18.00, imagen_url: img('Sopa_de_Man%C3%AD_de_Bolivia.jpg'), requiere_cocina: true },
    { nombre: 'Empanada de queso', descripcion: 'Empanada frita con queso.', categoria: 'ENTRADA', precio: 8.00, imagen_url: img('Empanadas_Fritas.jpg'), requiere_cocina: true },
    { nombre: 'Ensalada mixta', descripcion: 'Lechuga, tomate, cebolla y zanahoria.', categoria: 'ENTRADA', precio: 15.00, imagen_url: img('Ensalada_mixta_-_skaredy_kat.jpg'), requiere_cocina: true },
    { nombre: 'Pique macho', descripcion: 'Carne, salchicha, papa, huevo y verduras.', categoria: 'PLATO_FUERTE', precio: 45.00, imagen_url: img('Pique_Macho_Bolivia.jpg'), requiere_cocina: true },
    { nombre: 'Silpancho', descripcion: 'Carne apanada con arroz, papa, huevo y ensalada.', categoria: 'PLATO_FUERTE', precio: 38.00, imagen_url: img('SILPANCHO_COCHABAMBINO.jpg'), requiere_cocina: true },
    { nombre: 'Plato paceño', descripcion: 'Choclo, papa, queso, haba y llajua.', categoria: 'PLATO_FUERTE', precio: 35.00, imagen_url: img('Plato_pace%C3%B1o_con_carne.jpg'), requiere_cocina: true },
    { nombre: 'Chicharrón', descripcion: 'Cerdo frito con mote, chuño y llajua.', categoria: 'PLATO_FUERTE', precio: 48.00, imagen_url: img('Chicharr%C3%B3n_de_Cerdo.jpg'), requiere_cocina: true },
    { nombre: 'Milanesa de pollo', descripcion: 'Pollo apanado con arroz, papa y ensalada.', categoria: 'PLATO_FUERTE', precio: 36.00, imagen_url: img('G.A._Milanesa_de_pollo.jpg'), requiere_cocina: true },
    { nombre: 'Charque', descripcion: 'Charque con mote, papa, queso y huevo.', categoria: 'PLATO_FUERTE', precio: 50.00, imagen_url: img('CHARQUEKAN.jpg'), requiere_cocina: true },
    { nombre: 'Coca Cola 500 ml', descripcion: 'Bebida gaseosa personal.', categoria: 'BEBIDA', precio: 8.00, imagen_url: img('Coca-cola_bottle.jpg'), requiere_cocina: false },
    { nombre: 'Coca Cola 2 L', descripcion: 'Bebida gaseosa familiar.', categoria: 'BEBIDA', precio: 16.00, imagen_url: img('15-09-26-RalfR-WLC-0098_-_Coca-Cola_glass_bottle_(Germany).jpg'), requiere_cocina: false },
    { nombre: 'Limonada', descripcion: 'Limonada natural.', categoria: 'BEBIDA', precio: 12.00, imagen_url: img('Glass_of_lemonade.jpg'), requiere_cocina: false },
    { nombre: 'Mocochinchi', descripcion: 'Bebida tradicional de durazno deshidratado.', categoria: 'BEBIDA', precio: 10.00, imagen_url: img('Mocochinchi_boliviano.jpg'), requiere_cocina: false },
    { nombre: 'Flan casero', descripcion: 'Postre de flan con caramelo.', categoria: 'POSTRE', precio: 12.00, imagen_url: img('Flan_casero_de_postre.jpg'), requiere_cocina: true },
    { nombre: 'Gelatina', descripcion: 'Postre individual.', categoria: 'POSTRE', precio: 7.00, imagen_url: img('Gelatina_de_frutilla_(postre).jpg'), requiere_cocina: false },
    { nombre: 'Porción de arroz', descripcion: 'Acompañamiento adicional.', categoria: 'EXTRA', precio: 8.00, imagen_url: img('Cooked_white_rice.jpg'), requiere_cocina: true },
    { nombre: 'Porción de papa', descripcion: 'Acompañamiento adicional.', categoria: 'EXTRA', precio: 9.00, imagen_url: img('Fried_potatoes.jpg'), requiere_cocina: true },
    { nombre: 'Llajua extra', descripcion: 'Salsa picante adicional.', categoria: 'EXTRA', precio: 3.00, imagen_url: img('Llajua_boliviana.jpg'), requiere_cocina: false }
  ]);
}

async function seedPromocionesIniciales() {
  const totalPromociones = await Promocion.count();
  if (totalPromociones > 0) return;

  const hoy = new Date();
  const fin = new Date();
  fin.setFullYear(fin.getFullYear() + 1);

  await Promocion.bulkCreate([
    {
      codigo: 'CHUNOS10',
      descripcion: 'Descuento inicial para clientes de Los Chuños.',
      descuento_porcentaje: 10,
      fecha_inicio: hoy,
      fecha_fin: fin,
      activa: true
    },
    {
      codigo: 'MESA15',
      descripcion: 'Descuento para consumo de mesa.',
      descuento_porcentaje: 15,
      fecha_inicio: hoy,
      fecha_fin: fin,
      activa: true
    }
  ]);
}

async function startServer() {
  try {
    initModels();
    await sequelize.sync();
    await ensureProductoImagenColumn();
    await ensureOperationalColumns();
    await seedProductosIniciales();
    await seedPromocionesIniciales();
    iniciarHeartbeatTiempoReal();

    app.listen(PORT, () => {
      console.log(`Servidor backend corriendo en http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Error al iniciar el servidor:', error);
  }
}

startServer();
