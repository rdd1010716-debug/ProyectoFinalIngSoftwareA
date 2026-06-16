import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../../../components/Icons';
import ProductImage from '../../../components/ProductImage';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';

const NotificarConsumoCaja = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pedido, setPedido] = useState(null);
  const [productos, setProductos] = useState([]);
  const [categoria, setCategoria] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [consumo, setConsumo] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [pedidoRes, productosRes] = await Promise.all([
          api.get(`/pedidos/${id}`),
          api.get('/productos?activo=true')
        ]);
        setPedido(pedidoRes.data);
        setProductos(productosRes.data);
      } catch (error) {
        alert('No se pudo cargar el consumo de la mesa: ' + (error.response?.data?.error || error.message));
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

  const agregarConsumo = (producto) => {
    const item = {
      producto_id: producto.id,
      nombre_producto: producto.nombre,
      precio_unitario: Number(producto.precio),
      cantidad: 1
    };

    const existe = consumo.find(actual => actual.producto_id === item.producto_id);
    if (existe) {
      setConsumo(consumo.map(actual => actual.producto_id === item.producto_id ? { ...actual, cantidad: actual.cantidad + 1 } : actual));
    } else {
      setConsumo([...consumo, item]);
    }
  };

  const modificarCantidad = (productoId, cantidad) => {
    if (cantidad <= 0) {
      setConsumo(consumo.filter(item => item.producto_id !== productoId));
      return;
    }

    setConsumo(consumo.map(item => item.producto_id === productoId ? { ...item, cantidad } : item));
  };

  const totalNuevoConsumo = useMemo(() => {
    return consumo.reduce((sum, item) => sum + item.precio_unitario * item.cantidad, 0);
  }, [consumo]);

  const enviarConsumo = async () => {
    if (consumo.length === 0) {
      alert('Agrega al menos un producto para enviar a caja.');
      return;
    }

    setSaving(true);
    try {
      const response = await api.post(`/pedidos/${id}/consumo-caja`, {
        productos: consumo.map(item => ({ producto_id: item.producto_id, cantidad: item.cantidad })),
        usuarioActual: getUsuarioActual()
      });

      alert(`Consumo enviado a caja. Total actualizado: Bs. ${Number(response.data.totalActual).toFixed(2)}`);
      navigate('/pagos');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al enviar el consumo a caja.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div>Cargando consumo de mesa...</div>;

  const bloqueado = pedido.cerrado || ['PAGADO', 'CANCELADO', 'CERRADO'].includes(pedido.estado);

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Consumo adicional</div>
          <h1 className="page-title">Enviar consumo a caja</h1>
          <p className="page-description">
            Mesa {pedido.mesa_id || '-'} - Pedido {pedido.codigo} - Total actual Bs. {Number(pedido.total).toFixed(2)}
          </p>
        </div>
        <button className="btn btn-secondary" onClick={() => navigate('/pedidos')}>Volver</button>
      </div>

      {bloqueado ? (
        <div className="danger-note">La cuenta ya no admite consumos adicionales.</div>
      ) : (
        <div className="split-workspace">
          <div>
            <div className="toolbar-row">
              <div className="form-group">
                <label>Categoría</label>
                <select className="form-input" value={categoria} onChange={event => setCategoria(event.target.value)}>
                  {categorias.map(item => <option key={item} value={item}>{item}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Buscar producto</label>
                <div className="search-field">
                  <Icon name="search" />
                  <input className="form-input" value={busqueda} onChange={event => setBusqueda(event.target.value)} placeholder="Nombre o descripción" />
                </div>
              </div>
            </div>

            <div className="product-grid">
              {productosFiltrados.map(producto => (
                <div key={producto.id} className="product-card">
                  <ProductImage src={producto.imagen_url} alt={producto.nombre} category={producto.categoria} />
                  <div>
                    <strong>{producto.nombre}</strong>
                    <p>{producto.descripcion || producto.categoria}</p>
                  </div>
                  <div className="product-card-footer">
                    <span className="price">Bs. {Number(producto.precio).toFixed(2)}</span>
                    <button className="btn btn-primary" onClick={() => agregarConsumo(producto)}>Agregar</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="side-panel">
            <h3>Consumo adicional</h3>
            {consumo.length === 0 ? <p className="muted">No hay productos seleccionados.</p> : (
              <div className="cart-list">
                {consumo.map(item => (
                  <div key={item.producto_id} className="cart-item">
                    <span>{item.nombre_producto}</span>
                    <div className="qty-control">
                      <button className="btn btn-secondary" onClick={() => modificarCantidad(item.producto_id, item.cantidad - 1)}>-</button>
                      <span>{item.cantidad}</span>
                      <button className="btn btn-secondary" onClick={() => modificarCantidad(item.producto_id, item.cantidad + 1)}>+</button>
                      <span className="price">Bs. {(item.precio_unitario * item.cantidad).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
                <div className="total-row">
                  <span>Nuevo consumo:</span>
                  <span>Bs. {totalNuevoConsumo.toFixed(2)}</span>
                </div>
                <div className="total-row">
                  <span>Total mesa:</span>
                  <span>Bs. {(Number(pedido.total) + totalNuevoConsumo).toFixed(2)}</span>
                </div>
                <button className="btn btn-success" onClick={enviarConsumo} disabled={saving}>
                  {saving ? 'Enviando...' : 'Enviar consumo a caja'}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};

export default NotificarConsumoCaja;
