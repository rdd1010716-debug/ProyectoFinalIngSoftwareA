import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../../components/Icons';
import ProductImage from '../../../components/ProductImage';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';

const CrearPedido = () => {
  const navigate = useNavigate();
  const [mesaId, setMesaId] = useState('');
  const [clienteId, setClienteId] = useState('');
  const [productos, setProductos] = useState([]);
  const [categoria, setCategoria] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [carrito, setCarrito] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingProductos, setLoadingProductos] = useState(true);

  useEffect(() => {
    const cargarProductos = async () => {
      try {
        const res = await api.get('/productos?activo=true');
        setProductos(res.data);
      } catch (error) {
        alert('Error al cargar productos: ' + (error.response?.data?.error || error.message));
      } finally {
        setLoadingProductos(false);
      }
    };

    cargarProductos();
  }, []);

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

  const modificarCantidad = (id, cantidad) => {
    if (cantidad <= 0) {
      setCarrito(carrito.filter(p => p.producto_id !== id));
    } else {
      setCarrito(carrito.map(p => p.producto_id === id ? { ...p, cantidad } : p));
    }
  };

  const calcularTotal = () => {
    return carrito.reduce((sum, item) => sum + (item.precio_unitario * item.cantidad), 0);
  };

  const guardarPedido = async () => {
    if (carrito.length === 0) return alert('Debes agregar al menos un producto.');
    setLoading(true);
    try {
      await api.post('/pedidos', {
        mesa_id: mesaId || null,
        cliente_id: clienteId || null,
        productos: carrito,
        usuarioActual: getUsuarioActual()
      });
      alert('Pedido creado correctamente.');
      navigate('/pedidos');
    } catch (error) {
      alert('Error al crear el pedido: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Mesa y salón</div>
          <h1 className="page-title">Crear Nuevo Pedido</h1>
          <p className="page-description">Selecciona productos activos del catálogo y confirma el pedido para iniciar el flujo operativo.</p>
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label>ID de Mesa (opcional)</label>
          <input type="number" className="form-input" value={mesaId} onChange={e => setMesaId(e.target.value)} placeholder="Ej: 5" />
        </div>
        <div className="form-group">
          <label>ID de Cliente (opcional)</label>
          <input type="number" className="form-input" value={clienteId} onChange={e => setClienteId(e.target.value)} placeholder="Ej: 102" />
        </div>
      </div>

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
          {loadingProductos ? <p>Cargando productos...</p> : (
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
                    <button className="btn btn-primary" onClick={() => agregarAlCarrito(p)}>Agregar</button>
                  </div>
                </div>
              ))}
              {productosFiltrados.length === 0 && <p>No hay productos activos con ese filtro.</p>}
            </div>
          )}
        </div>

        <aside className="side-panel">
          <h3>Detalle de Pedido</h3>
          {carrito.length === 0 ? <p className="muted">El carrito está vacío.</p> : (
            <div className="cart-list">
              {carrito.map(c => (
                <div key={c.producto_id} className="cart-item">
                  <span>{c.nombre_producto}</span>
                  <div className="qty-control">
                    <button className="btn btn-secondary" onClick={() => modificarCantidad(c.producto_id, c.cantidad - 1)}>-</button>
                    <span>{c.cantidad}</span>
                    <button className="btn btn-secondary" onClick={() => modificarCantidad(c.producto_id, c.cantidad + 1)}>+</button>
                    <span className="price">Bs. {(c.precio_unitario * c.cantidad).toFixed(2)}</span>
                  </div>
                </div>
              ))}
              <div className="total-row">
                <span>Total:</span>
                <span>Bs. {calcularTotal().toFixed(2)}</span>
              </div>
              <button className="btn btn-success" onClick={guardarPedido} disabled={loading}>
                {loading ? 'Guardando...' : 'Confirmar Pedido'}
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};

export default CrearPedido;
