import { useEffect, useMemo, useState } from 'react';
import Icon from '../../../components/Icons';
import ProductImage from '../../../components/ProductImage';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';

const ClienteDeliveryPedido = () => {
  const [productos, setProductos] = useState([]);
  const [categoria, setCategoria] = useState('TODOS');
  const [busqueda, setBusqueda] = useState('');
  const [carrito, setCarrito] = useState([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [pedidoCreado, setPedidoCreado] = useState(null);
  const [form, setForm] = useState({
    cliente_nombre: '',
    cliente_telefono: '',
    delivery_direccion: '',
    delivery_referencia: '',
    delivery_latitud: '',
    delivery_longitud: '',
    delivery_notas: '',
    metodoPago: 'EFECTIVO',
    qr_referencia: '',
    qr_comprobante_nombre: '',
    qr_comprobante_tipo: '',
    qr_comprobante_data: ''
  });

  useEffect(() => {
    let activo = true;

    const cargarProductosIniciales = async () => {
      try {
        const res = await api.get('/productos?activo=true');
        if (activo) setProductos(res.data);
      } catch (error) {
        alert('Error al cargar menú: ' + (error.response?.data?.error || error.message));
      } finally {
        if (activo) setLoading(false);
      }
    };

    cargarProductosIniciales();

    return () => {
      activo = false;
    };
  }, []);

  const categorias = useMemo(() => ['TODOS', ...Array.from(new Set(productos.map(p => p.categoria)))], [productos]);

  const productosFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return productos.filter(producto => {
      const coincideCategoria = categoria === 'TODOS' || producto.categoria === categoria;
      const coincideTexto = !texto || producto.nombre.toLowerCase().includes(texto) || (producto.descripcion || '').toLowerCase().includes(texto);
      return coincideCategoria && coincideTexto;
    });
  }, [productos, categoria, busqueda]);

  const total = carrito.reduce((sum, item) => sum + item.precio_unitario * item.cantidad, 0);

  const cambiarCampo = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const agregarProducto = (producto) => {
    const item = {
      producto_id: producto.id,
      nombre_producto: producto.nombre,
      precio_unitario: Number(producto.precio),
      requiere_cocina: producto.requiere_cocina,
      cantidad: 1
    };

    const existe = carrito.find(p => p.producto_id === item.producto_id);
    if (existe) {
      setCarrito(carrito.map(p => p.producto_id === item.producto_id ? { ...p, cantidad: p.cantidad + 1 } : p));
    } else {
      setCarrito([...carrito, item]);
    }
  };

  const cambiarCantidad = (productoId, cantidad) => {
    if (cantidad <= 0) {
      setCarrito(carrito.filter(item => item.producto_id !== productoId));
      return;
    }
    setCarrito(carrito.map(item => item.producto_id === productoId ? { ...item, cantidad } : item));
  };

  const obtenerGps = () => {
    if (!navigator.geolocation) {
      alert('El navegador no soporta geolocalización.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm(prev => ({
          ...prev,
          delivery_latitud: position.coords.latitude.toFixed(7),
          delivery_longitud: position.coords.longitude.toFixed(7)
        }));
      },
      () => alert('No se pudo obtener la ubicación. Revisa permisos del navegador.')
    );
  };

  const generarQr = () => {
    const referencia = `QR-CLIENTE-${Date.now()}`;
    cambiarCampo('qr_referencia', referencia);
  };

  const cargarComprobanteQr = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setForm(prev => ({
        ...prev,
        qr_comprobante_nombre: '',
        qr_comprobante_tipo: '',
        qr_comprobante_data: ''
      }));
      return;
    }

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      event.target.value = '';
      return alert('El comprobante debe ser una imagen o PDF.');
    }
    if (file.size > 3 * 1024 * 1024) {
      event.target.value = '';
      return alert('El comprobante debe pesar menos de 3 MB.');
    }

    const reader = new FileReader();
    reader.onload = () => {
      setForm(prev => ({
        ...prev,
        qr_comprobante_nombre: file.name,
        qr_comprobante_tipo: file.type,
        qr_comprobante_data: reader.result
      }));
    };
    reader.onerror = () => alert('No se pudo leer el comprobante local.');
    reader.readAsDataURL(file);
  };

  const enviarPedido = async () => {
    if (carrito.length === 0) return alert('Agrega al menos un producto.');
    if (!form.cliente_nombre || !form.cliente_telefono || !form.delivery_direccion) {
      return alert('Nombre, teléfono y dirección son obligatorios.');
    }
    if (!form.delivery_latitud || !form.delivery_longitud) {
      return alert('Debes registrar la ubicación GPS.');
    }
    if (form.metodoPago === 'QR' && !form.qr_referencia) {
      return alert('Genera el QR falso antes de enviar el pedido.');
    }
    if (form.metodoPago === 'QR' && !form.qr_comprobante_data) {
      return alert('Adjunta el comprobante local del pago QR.');
    }

    setGuardando(true);
    try {
      const res = await api.post('/pedidos/delivery-cliente', {
        ...form,
        delivery_latitud: Number(form.delivery_latitud),
        delivery_longitud: Number(form.delivery_longitud),
        productos: carrito,
        usuarioActual: getUsuarioActual()
      });
      setPedidoCreado(res.data.pedido);
      setCarrito([]);
      alert('Pedido enviado a caja. Espera confirmación y asignación a delivery.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al enviar pedido.');
    } finally {
      setGuardando(false);
    }
  };

  if (loading) return <div>Cargando menú...</div>;

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Usuario general</div>
          <h1 className="page-title">Pedir Delivery</h1>
          <p className="page-description">Arma el pedido, registra los datos de entrega y deja el pago listo para caja.</p>
        </div>
      </div>

      {pedidoCreado && (
        <div className="notice">
          <strong>Pedido enviado:</strong> {pedidoCreado.codigo} - Estado: {pedidoCreado.estado} - Delivery: {pedidoCreado.delivery_estado}
        </div>
      )}

      <div className="split-workspace">
        <section>
          <div className="toolbar-row">
            <div className="form-group">
              <label>Categoría</label>
              <select className="form-input" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                {categorias.map(item => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Buscar en el menú</label>
              <div className="search-field">
                <Icon name="search" />
                <input className="form-input" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Nombre o descripción" />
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
                  <button className="btn btn-primary" onClick={() => agregarProducto(producto)}>Agregar</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="side-panel">
          <h2>Datos de entrega</h2>
          <div className="cart-list">
            <div className="form-group">
              <label>Nombre completo</label>
              <input className="form-input" value={form.cliente_nombre} onChange={(e) => cambiarCampo('cliente_nombre', e.target.value)} placeholder="Ej: Ricardo Núñez" />
            </div>
            <div className="form-group">
              <label>Teléfono</label>
              <input className="form-input" value={form.cliente_telefono} onChange={(e) => cambiarCampo('cliente_telefono', e.target.value)} placeholder="Ej: 70000000" />
            </div>
            <div className="form-group">
              <label>Dirección exacta</label>
              <input className="form-input" value={form.delivery_direccion} onChange={(e) => cambiarCampo('delivery_direccion', e.target.value)} placeholder="Calle, zona, número" />
            </div>
            <div className="form-group">
              <label>Referencia</label>
              <input className="form-input" value={form.delivery_referencia} onChange={(e) => cambiarCampo('delivery_referencia', e.target.value)} placeholder="Color de puerta, edificio, esquina" />
            </div>
            <div className="form-group">
              <label>Notas para el repartidor</label>
              <textarea className="form-input" value={form.delivery_notas} onChange={(e) => cambiarCampo('delivery_notas', e.target.value)} placeholder="Indicaciones o aclaraciones" rows="3" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Latitud</label>
                <input className="form-input" value={form.delivery_latitud} onChange={(e) => cambiarCampo('delivery_latitud', e.target.value)} placeholder="-17.78" />
              </div>
              <div className="form-group">
                <label>Longitud</label>
                <input className="form-input" value={form.delivery_longitud} onChange={(e) => cambiarCampo('delivery_longitud', e.target.value)} placeholder="-63.18" />
              </div>
              <button className="btn btn-secondary" onClick={obtenerGps}>
                <Icon name="map" />
                GPS
              </button>
            </div>
          </div>

          <h3>Método de pago</h3>
          <div className="form-row">
            <button className={form.metodoPago === 'EFECTIVO' ? 'btn btn-primary' : 'btn'} onClick={() => cambiarCampo('metodoPago', 'EFECTIVO')}>Efectivo</button>
            <button className={form.metodoPago === 'QR' ? 'btn btn-primary' : 'btn'} onClick={() => cambiarCampo('metodoPago', 'QR')}>QR</button>
          </div>

          {form.metodoPago === 'QR' && (
            <div className="qr-panel">
              <div className="qr-fake">
                {Array.from({ length: 25 }).map((_, index) => (
                  <span key={index} style={{ background: (index + (form.qr_referencia ? form.qr_referencia.length : 0)) % 3 === 0 ? '#000' : '#fff', border: '1px solid #000' }} />
                ))}
              </div>
              <strong>{form.qr_referencia || 'QR sin generar'}</strong>
              <p style={{ margin: '0.5rem 0' }}>QR falso para simulación. Caja debe validarlo antes de enviar a delivery.</p>
              <button className="btn btn-primary" onClick={generarQr}>Generar QR falso</button>
              <div className="form-group" style={{ marginTop: '0.75rem' }}>
                <label>Comprobante de pago</label>
                <input className="form-input" type="file" accept="image/*,application/pdf" onChange={cargarComprobanteQr} />
                {form.qr_comprobante_nombre && (
                  <small className="muted">Adjunto: {form.qr_comprobante_nombre}</small>
                )}
              </div>
            </div>
          )}

          <h3>Detalle</h3>
          <div className="cart-list">
            {carrito.map(item => (
              <div key={item.producto_id} className="cart-item">
                <span>{item.nombre_producto}</span>
                <div className="qty-control">
                  <button className="btn btn-secondary" onClick={() => cambiarCantidad(item.producto_id, item.cantidad - 1)}>-</button>
                  <span>{item.cantidad}</span>
                  <button className="btn btn-secondary" onClick={() => cambiarCantidad(item.producto_id, item.cantidad + 1)}>+</button>
                </div>
              </div>
            ))}
            {carrito.length === 0 && <p className="muted">No hay productos agregados.</p>}
            <div className="total-row">
              <span>Total</span>
              <span>Bs. {total.toFixed(2)}</span>
            </div>
            <button className="btn btn-success" onClick={enviarPedido} disabled={guardando}>
              {guardando ? 'Enviando...' : 'Enviar pedido delivery'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ClienteDeliveryPedido;
