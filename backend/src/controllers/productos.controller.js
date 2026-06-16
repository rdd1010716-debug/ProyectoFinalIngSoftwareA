const { Producto } = require('../models');
const { emitirEvento } = require('../services/realtime');

exports.obtenerProductos = async (req, res) => {
  try {
    const where = {};
    if (req.query.activo !== undefined) {
      where.activo = req.query.activo === 'true';
    }

    const productos = await Producto.findAll({
      where,
      order: [['categoria', 'ASC'], ['nombre', 'ASC']]
    });

    res.json(productos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.crearProducto = async (req, res) => {
  try {
    const { nombre, descripcion, categoria, precio, imagen_url, requiere_cocina, activo } = req.body;

    if (!nombre || precio === undefined || precio === null) {
      return res.status(400).json({ error: 'Nombre y precio son obligatorios.' });
    }

    if (Number(precio) <= 0) {
      return res.status(400).json({ error: 'El precio debe ser mayor a cero.' });
    }

    const producto = await Producto.create({
      nombre,
      descripcion,
      categoria,
      precio,
      imagen_url,
      requiere_cocina,
      activo
    });

    emitirEvento('PRODUCTO_CREADO', { productoId: producto.id, nombre: producto.nombre });
    res.status(201).json(producto);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.actualizarProducto = async (req, res) => {
  try {
    const { id } = req.params;
    const producto = await Producto.findByPk(id);

    if (!producto) return res.status(404).json({ error: 'Producto no encontrado.' });

    if (req.body.precio !== undefined && Number(req.body.precio) <= 0) {
      return res.status(400).json({ error: 'El precio debe ser mayor a cero.' });
    }

    await producto.update(req.body);
    emitirEvento('PRODUCTO_ACTUALIZADO', { productoId: producto.id, nombre: producto.nombre });
    res.json(producto);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.cambiarEstadoProducto = async (req, res) => {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    const producto = await Producto.findByPk(id);

    if (!producto) return res.status(404).json({ error: 'Producto no encontrado.' });
    if (activo === undefined) return res.status(400).json({ error: 'Debe indicar el estado activo.' });

    producto.activo = Boolean(activo);
    await producto.save();
    emitirEvento('PRODUCTO_ESTADO_ACTUALIZADO', { productoId: producto.id, nombre: producto.nombre, activo: producto.activo });

    res.json(producto);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};
