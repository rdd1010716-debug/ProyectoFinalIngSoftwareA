import { useEffect, useMemo, useState } from 'react';
import Icon from '../../../components/Icons';
import ProductImage from '../../../components/ProductImage';
import api from '../../../services/api';
import { isProductoRealtimeEvent, useRealtimeUpdates } from '../../../services/realtime';

const CATEGORIAS = ['ENTRADA', 'PLATO_FUERTE', 'BEBIDA', 'POSTRE', 'EXTRA'];

const emptyForm = {
  nombre: '',
  descripcion: '',
  categoria: 'PLATO_FUERTE',
  precio: '',
  imagen_url: '',
  requiere_cocina: true,
  activo: true
};

const CatalogoProductos = () => {
  const [productos, setProductos] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editandoId, setEditandoId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filtro, setFiltro] = useState('');

  useEffect(() => {
    const cargarProductosIniciales = async () => {
      try {
        const res = await api.get('/productos');
        setProductos(res.data);
      } catch (error) {
        alert('Error al cargar catálogo: ' + (error.response?.data?.error || error.message));
      } finally {
        setLoading(false);
      }
    };

    cargarProductosIniciales();
  }, []);

  const cargarProductos = async () => {
    try {
      const res = await api.get('/productos');
      setProductos(res.data);
    } catch (error) {
      alert('Error al cargar catálogo: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const realtime = useRealtimeUpdates((event) => {
    if (isProductoRealtimeEvent(event.tipo)) {
      cargarProductos();
    }
  });

  const productosFiltrados = useMemo(() => {
    const texto = filtro.trim().toLowerCase();
    if (!texto) return productos;
    return productos.filter(producto =>
      producto.nombre.toLowerCase().includes(texto) ||
      producto.categoria.toLowerCase().includes(texto) ||
      (producto.descripcion || '').toLowerCase().includes(texto)
    );
  }, [productos, filtro]);

  const cambiarCampo = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const guardarProducto = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        precio: Number(form.precio),
        requiere_cocina: Boolean(form.requiere_cocina),
        activo: Boolean(form.activo)
      };

      if (editandoId) {
        await api.put(`/productos/${editandoId}`, payload);
      } else {
        await api.post('/productos', payload);
      }

      setForm(emptyForm);
      setEditandoId(null);
      await cargarProductos();
    } catch (error) {
      alert('Error al guardar producto: ' + (error.response?.data?.error || error.message));
    } finally {
      setSaving(false);
    }
  };

  const editarProducto = (producto) => {
    setEditandoId(producto.id);
    setForm({
      nombre: producto.nombre,
      descripcion: producto.descripcion || '',
      categoria: producto.categoria,
      precio: Number(producto.precio),
      imagen_url: producto.imagen_url || '',
      requiere_cocina: producto.requiere_cocina,
      activo: producto.activo
    });
  };

  const cambiarEstado = async (producto) => {
    try {
      await api.patch(`/productos/${producto.id}/estado`, { activo: !producto.activo });
      await cargarProductos();
    } catch (error) {
      alert('Error al cambiar estado: ' + (error.response?.data?.error || error.message));
    }
  };

  if (loading) return <div>Cargando catálogo...</div>;

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Menú dinámico</div>
          <h1 className="page-title">Catálogo de Productos</h1>
          <p className="page-description">Administra productos activos, cocina y precios usados por pedidos de mesa y delivery.</p>
        </div>
        <div className="search-field">
          <Icon name="search" />
          <input
            className="form-input"
            value={filtro}
            onChange={(event) => setFiltro(event.target.value)}
            placeholder="Buscar producto"
            aria-label="Buscar producto"
          />
        </div>
        <span className={realtime.connected ? 'realtime-pill active' : 'realtime-pill'}>
          {realtime.connected ? 'Tiempo real activo' : 'Reconectando'}
        </span>
      </div>

      <form onSubmit={guardarProducto} className="catalog-form">
        <div className="form-group">
          <label>Nombre</label>
          <input className="form-input" value={form.nombre} onChange={(event) => cambiarCampo('nombre', event.target.value)} required />
        </div>
        <div className="form-group">
          <label>Categoría</label>
          <select className="form-input" value={form.categoria} onChange={(event) => cambiarCampo('categoria', event.target.value)}>
            {CATEGORIAS.map(categoria => <option key={categoria} value={categoria}>{categoria}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label>Precio Bs.</label>
          <input className="form-input" type="number" min="0.01" step="0.01" value={form.precio} onChange={(event) => cambiarCampo('precio', event.target.value)} required />
        </div>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Guardando...' : editandoId ? 'Actualizar' : 'Crear'}
        </button>
        <div className="form-group form-span-2">
          <label>Descripción</label>
          <input className="form-input" value={form.descripcion} onChange={(event) => cambiarCampo('descripcion', event.target.value)} />
        </div>
        <div className="form-group form-span-2">
          <label>Imagen del producto</label>
          <input className="form-input" value={form.imagen_url} onChange={(event) => cambiarCampo('imagen_url', event.target.value)} placeholder="https://..." />
        </div>
        <label className="check-row">
          <input type="checkbox" checked={form.requiere_cocina} onChange={(event) => cambiarCampo('requiere_cocina', event.target.checked)} />
          Requiere cocina
        </label>
        <label className="check-row">
          <input type="checkbox" checked={form.activo} onChange={(event) => cambiarCampo('activo', event.target.checked)} />
          Activo
        </label>
      </form>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Categoría</th>
              <th>Precio</th>
              <th>Cocina</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {productosFiltrados.map(producto => (
              <tr key={producto.id}>
                <td data-label="Producto">
                  <div className="product-cell">
                    <ProductImage src={producto.imagen_url} alt={producto.nombre} category={producto.categoria} compact />
                    <div>
                      <strong>{producto.nombre}</strong>
                      <div className="muted">{producto.descripcion || '-'}</div>
                    </div>
                  </div>
                </td>
                <td data-label="Categoría">{producto.categoria}</td>
                <td data-label="Precio"><span className="price">Bs. {Number(producto.precio).toFixed(2)}</span></td>
                <td data-label="Cocina">{producto.requiere_cocina ? 'Sí' : 'No'}</td>
                <td data-label="Estado"><span className={`badge ${producto.activo ? 'pagado' : 'cancelado'}`}>{producto.activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
                <td data-label="Acciones">
                  <div className="btn-stack">
                    <button type="button" className="btn btn-secondary" onClick={() => editarProducto(producto)}>Editar</button>
                    <button type="button" className={producto.activo ? 'btn btn-danger' : 'btn btn-success'} onClick={() => cambiarEstado(producto)}>
                      {producto.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {productosFiltrados.length === 0 && (
              <tr>
                <td colSpan="6" className="empty-row">No hay productos para mostrar.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CatalogoProductos;
