import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../../../components/Icons';
import ProductImage from '../../../components/ProductImage';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';

const ModificarPedido = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [productos, setProductos] = useState([]);
  const [categoria, setCategoria] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [carrito, setCarrito] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [estadoActual, setEstadoActual] = useState('');

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [pedidoRes, productosRes] = await Promise.all([
          api.get(`/pedidos/${id}`),
          api.get('/productos?activo=true')
        ]);

        setProductos(productosRes.data);
        setEstadoActual(pedidoRes.data.estado);
        setCarrito((pedidoRes.data.detalles || []).map(detalle => ({
          producto_id: detalle.producto_id,
          nombre_producto: detalle.nombre_producto,
          precio_unitario: Number(detalle.precio_unitario),
          cantidad: detalle.cantidad,
          requiere_cocina: detalle.requiere_cocina
        })));
      } catch (error) {
        alert('No se pudo cargar el pedido: ' + (error.response?.data?.error || error.message));
        navigate('/pedidos');
      } finally {
        setLoading(false);
      }
    };

    cargarDatos();
  }, [id, navigate]);

  const categorias = useMemo(() => {
    return ['TODOS', ...Array.from(new Set(productos.map(producto => producto.categoria)))];
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return productos.filter(producto => {
      const coincideCategoria = categoria === 'TODOS' || producto.categoria === categoria;
      const coincideTexto = !texto || producto.nombre.toLowerCase().includes(texto) || (producto.descripcion || '').toLowerCase().includes(texto);
      return coincideCategoria && coincideTexto;
    });
  }, [productos, categoria, busqueda]);

  const agregarAlCarrito = (producto) => {
    const productoPedido = {
      producto_id: producto.id,
      nombre_producto: producto.nombre,
      precio_unitario: Number(producto.precio),
      requiere_cocina: producto.requiere_cocina,
      cantidad: 1
    };

    const existe = carrito.find(p => p.producto_id === productoPedido.producto_id);
    if (existe) {
      setCarrito(carrito.map(p => p.producto_id === productoPedido.producto_id ? { ...p, cantidad: p.cantidad + 1 } : p));
    } else {
      setCarrito([...carrito, productoPedido]);
    }
  };

  const modificarCantidad = (prodId, cantidad) => {
    if (cantidad <= 0) {
      setCarrito(carrito.filter(p => p.producto_id !== prodId));
    } else {
      setCarrito(carrito.map(p => p.producto_id === prodId ? { ...p, cantidad } : p));
    }
  };

  const calcularTotal = () => {
    return carrito.reduce((sum, item) => sum + (item.precio_unitario * item.cantidad), 0);
  };

  const guardarCambios = async () => {
    if (estadoActual !== 'REGISTRADO') {
      return alert('Solo se puede modificar un pedido mientras se mantiene REGISTRADO.');
    }
    if (carrito.length === 0) return alert('El pedido no puede quedar vacío.');
    setSaving(true);
    try {
      await api.put(`/pedidos/${id}`, {
        productos: carrito,
        usuarioActual: getUsuarioActual()
      });
      alert('Pedido modificado correctamente.');
      navigate('/pedidos');
    } catch (error) {
      alert('Error al modificar: ' + (error.response?.data?.error || error.message));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Cargando detalle del pedido...</div>;
  const editable = estadoActual === 'REGISTRADO';

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Edición controlada</div>
          <h1 className="page-title">Modificar Pedido #{id}</h1>
          <p className="page-description">Solo se puede modificar mientras el pedido permanece en estado REGISTRADO.</p>
        </div>
        <span className="badge registrado">{estadoActual || 'Cargando...'}</span>
      </div>

      {!editable && (
        <div className="danger-note">
          Este pedido ya cambió de estado. Solo los pedidos REGISTRADOS pueden modificarse.
        </div>
      )}

      <div className="split-workspace">
        <div>
          <div className="toolbar-row">
            <div className="form-group">
              <label>Categoría</label>
              <select className="form-input" value={categoria} onChange={e => setCategoria(e.target.value)}>
                {categorias.map(item => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Buscar producto</label>
              <div className="search-field">
                <Icon name="search" />
                <input className="form-input" value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Nombre o descripción" />
              </div>
            </div>
          </div>

          <div className="product-grid">
            {productosFiltrados.map(p => (
              <div key={p.id} className="product-card">
                <ProductImage src={p.imagen_url} alt={p.nombre} category={p.categoria} />
                <div>
                  <strong>{p.nombre}</strong>
                  <p>{p.descripcion || p.categoria}</p>
                </div>
                <div className="product-card-footer">
                  <span className="price">Bs. {Number(p.precio).toFixed(2)}</span>
                  <button className="btn btn-primary" onClick={() => agregarAlCarrito(p)} disabled={!editable}>Agregar</button>
                </div>
              </div>
            ))}
            {productosFiltrados.length === 0 && <p className="muted">No hay productos activos con ese filtro.</p>}
          </div>
        </div>

        <aside className="side-panel">
          <h3>Detalle de Pedido</h3>
          {carrito.length === 0 ? <p className="muted">El pedido está vacío.</p> : (
            <div className="cart-list">
              {carrito.map(c => (
                <div key={c.producto_id} className="cart-item">
                  <span>{c.nombre_producto}</span>
                  <div className="qty-control">
                    <button className="btn btn-secondary" onClick={() => modificarCantidad(c.producto_id, c.cantidad - 1)} disabled={!editable}>-</button>
                    <span>{c.cantidad}</span>
                    <button className="btn btn-secondary" onClick={() => modificarCantidad(c.producto_id, c.cantidad + 1)} disabled={!editable}>+</button>
                    <span className="price">Bs. {(c.precio_unitario * c.cantidad).toFixed(2)}</span>
                  </div>
                </div>
              ))}
              <div className="total-row">
                <span>Total:</span>
                <span>Bs. {calcularTotal().toFixed(2)}</span>
              </div>
              <button className="btn btn-success" onClick={guardarCambios} disabled={saving || !editable}>
                {saving ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default ModificarPedido;
