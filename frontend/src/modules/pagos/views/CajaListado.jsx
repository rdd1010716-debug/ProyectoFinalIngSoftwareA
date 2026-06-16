import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';
import { isPedidoRealtimeEvent, useRealtimeUpdates } from '../../../services/realtime';

const renderDetallePedido = (pedido) => {
  const detalles = pedido.detalles || [];
  if (detalles.length === 0) {
    return <span style={{ color: 'var(--text-muted)' }}>Sin detalle</span>;
  }

  return (
    <div className="order-detail-list">
      {detalles.map(detalle => (
        <div className="order-detail-item" key={detalle.id || `${pedido.id}-${detalle.producto_id}-${detalle.nombre_producto}`}>
          <div className="order-detail-main">
            <span><strong>{detalle.cantidad}x</strong> {detalle.nombre_producto}</span>
            <span>Bs. {Number(detalle.subtotal).toFixed(2)}</span>
          </div>
          {detalle.requiere_cocina ? (
            <span className="badge kitchen">{detalle.estado_cocina || 'REGISTRADO'}</span>
          ) : (
            <span className="kitchen-note">No requiere cocina</span>
          )}
        </div>
      ))}
    </div>
  );
};

const CajaListado = () => {
  const [pedidosCobrar, setPedidosCobrar] = useState([]);
  const [consumosMesa, setConsumosMesa] = useState([]);
  const [deliverySolicitudes, setDeliverySolicitudes] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const cargarCaja = async () => {
    try {
      const res = await api.get('/pedidos');
      const pedidos = res.data;

      setPedidosCobrar(pedidos.filter(p => ['LISTO', 'ENTREGADO', 'CERRADO'].includes(p.estado)));
      setConsumosMesa(pedidos.filter(p =>
        p.mesa_id &&
        !p.cerrado &&
        !['PAGADO', 'CANCELADO'].includes(p.estado)
      ));
      setDeliverySolicitudes(pedidos.filter(p =>
        !p.mesa_id &&
        p.delivery_estado === 'SOLICITADO' &&
        !['CANCELADO', 'ENTREGADO', 'PAGADO', 'INCIDENCIA'].includes(p.estado)
      ));
    } catch (error) {
      alert('Error al cargar caja: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      cargarCaja();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const realtime = useRealtimeUpdates((event) => {
    if (isPedidoRealtimeEvent(event.tipo)) {
      cargarCaja();
    }
  });

  const validarQr = async (pedido) => {
    try {
      await api.post(`/pedidos/${pedido.id}/validar-qr-delivery`, {
        usuarioActual: getUsuarioActual()
      });
      await cargarCaja();
      alert('QR validado correctamente.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al validar QR.');
    }
  };

  const abrirComprobanteQr = (pedido) => {
    if (!pedido.qr_comprobante_data) return alert('El pedido no tiene comprobante QR adjunto.');
    const win = window.open();
    if (!win) return alert('El navegador bloqueo la vista del comprobante.');
    win.document.write(`
      <title>${pedido.qr_comprobante_nombre || 'Comprobante QR'}</title>
      <iframe src="${pedido.qr_comprobante_data}" style="border:0;width:100%;height:100vh;"></iframe>
    `);
    win.document.close();
  };

  const enviarACocina = async (pedido) => {
    try {
      await api.post(`/pedidos/${pedido.id}/notificar-cocina`, {
        usuarioActual: getUsuarioActual()
      });
      await cargarCaja();
      alert('Pedido enviado a cocina.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al enviar a cocina.');
    }
  };

  const asignarDelivery = async (pedido) => {
    try {
      await api.post(`/pedidos/${pedido.id}/asignar-delivery`, {
        usuarioActual: getUsuarioActual(),
        repartidorId: 4
      });
      await cargarCaja();
      alert('Pedido enviado al panel de repartidores.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al asignar delivery.');
    }
  };

  if (loading) return <div>Cargando pedidos en caja...</div>;

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Caja y cobros</div>
          <h1 className="page-title">Caja - Pedidos y Consumos</h1>
          <p className="page-description">Mesas abiertas, solicitudes delivery y pedidos listos para procesar pago.</p>
        </div>
        <span className={realtime.connected ? 'realtime-pill active' : 'realtime-pill'}>
          {realtime.connected ? 'Tiempo real activo' : 'Reconectando'}
        </span>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>Delivery pendiente</span>
          <strong>{deliverySolicitudes.length}</strong>
        </div>
        <div className="stat-card">
          <span>Mesas abiertas</span>
          <strong>{consumosMesa.length}</strong>
        </div>
        <div className="stat-card">
          <span>Listos para cobro</span>
          <strong>{pedidosCobrar.length}</strong>
        </div>
      </div>

      <section className="orders-section">
      <div className="orders-section-header">
        <div>
          <h2>Solicitudes delivery de clientes</h2>
          <p>Valida QR si corresponde y envía el pedido al panel del repartidor.</p>
        </div>
        <span>{deliverySolicitudes.length} solicitud{deliverySolicitudes.length === 1 ? '' : 'es'}</span>
      </div>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Cliente</th>
              <th>Dirección</th>
              <th>Detalle</th>
              <th>Pago</th>
              <th>Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {deliverySolicitudes.map(p => (
              <tr key={p.id}>
                <td data-label="Pedido"><strong>{p.codigo}</strong></td>
                <td data-label="Cliente">
                  <strong>{p.cliente_nombre}</strong>
                  <div className="muted">{p.cliente_telefono}</div>
                </td>
                <td data-label="Dirección">
                  <div>{p.delivery_direccion}</div>
                  <small className="muted">{p.delivery_referencia || '-'}</small>
                  {p.delivery_latitud && p.delivery_longitud && (
                    <div>
                      <a href={`https://www.google.com/maps?q=${p.delivery_latitud},${p.delivery_longitud}`} target="_blank" rel="noreferrer">Ver GPS</a>
                    </div>
                  )}
                </td>
                <td data-label="Detalle">{renderDetallePedido(p)}</td>
                <td data-label="Pago">
                  <span className="badge delivery">{p.metodo_pago_seleccionado}</span>
                  {p.metodo_pago_seleccionado === 'QR' && (
                    <div className="muted">
                      {p.qr_referencia} - {p.qr_estado}
                    </div>
                  )}
                  {p.metodo_pago_seleccionado === 'QR' && (
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => abrirComprobanteQr(p)}
                      disabled={!p.qr_comprobante_data}
                    >
                      Ver comprobante
                    </button>
                  )}
                </td>
                <td data-label="Total"><span className="price">Bs. {Number(p.total).toFixed(2)}</span></td>
                <td data-label="Acciones">
                  <div className="btn-stack">
                    {p.metodo_pago_seleccionado === 'QR' && p.qr_estado !== 'CONFIRMADO' && (
                      <button className="btn btn-primary" onClick={() => validarQr(p)} disabled={!p.qr_comprobante_data}>Validar QR</button>
                    )}
                    {p.estado === 'REGISTRADO' && (p.metodo_pago_seleccionado !== 'QR' || p.qr_estado === 'CONFIRMADO') && (
                      <button className="btn btn-secondary" onClick={() => enviarACocina(p)}>Enviar a cocina</button>
                    )}
                    <button
                      className="btn btn-success"
                      onClick={() => asignarDelivery(p)}
                      disabled={p.estado !== 'LISTO' || (p.metodo_pago_seleccionado === 'QR' && p.qr_estado !== 'CONFIRMADO')}
                    >
                      {p.estado !== 'LISTO' ? 'Esperando cocina' : 'Enviar a delivery'}
                    </button>
                    <button className="btn btn-secondary" onClick={() => navigate(`/pedidos/${p.id}/historial`)}>
                      Historial
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {deliverySolicitudes.length === 0 && (
              <tr>
                <td colSpan="7" className="empty-row">No hay solicitudes delivery pendientes.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </section>

      <section className="orders-section">
      <div className="orders-section-header">
        <div>
          <h2>Consumos de mesa abiertos</h2>
          <p>Agrega consumos adicionales o cierra la mesa para pasar a cobro.</p>
        </div>
        <span>{consumosMesa.length} mesa{consumosMesa.length === 1 ? '' : 's'}</span>
      </div>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Mesa</th>
              <th>Pedido</th>
              <th>Estado</th>
              <th>Detalle</th>
              <th>Consumo total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {consumosMesa.map(p => (
              <tr key={p.id}>
                <td data-label="Mesa"><span className="badge mesa">Mesa {p.mesa_id}</span></td>
                <td data-label="Pedido"><strong>{p.codigo}</strong></td>
                <td data-label="Estado"><span className="badge registrado">{p.estado}</span></td>
                <td data-label="Detalle">{renderDetallePedido(p)}</td>
                <td data-label="Consumo total"><strong className="price">Bs. {parseFloat(p.total).toFixed(2)}</strong></td>
                <td data-label="Acciones">
                  <div className="btn-stack">
                    <button className="btn btn-secondary" onClick={() => navigate(`/pedidos/${p.id}/consumo-caja`)}>
                      Agregar consumo
                    </button>
                    <button className="btn btn-danger" onClick={() => navigate(`/pagos/cerrar-mesa/${p.id}`)}>
                      Cerrar mesa
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {consumosMesa.length === 0 && (
              <tr>
                <td colSpan="6" className="empty-row">No hay mesas abiertas con consumo pendiente.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </section>

      <section className="orders-section">
      <div className="orders-section-header">
        <div>
          <h2>Pedidos listos para cobro</h2>
          <p>Pedidos cerrados o listos para registrar el método de pago.</p>
        </div>
        <span>{pedidosCobrar.length} pedido{pedidosCobrar.length === 1 ? '' : 's'}</span>
      </div>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Código</th>
              <th>Mesa / Tipo</th>
              <th>Detalle</th>
              <th>Fecha de Creación</th>
              <th>Estado</th>
              <th>Total a cobrar</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            {pedidosCobrar.map(p => (
              <tr key={p.id}>
                <td data-label="Código"><strong>{p.codigo}</strong></td>
                <td data-label="Mesa / Tipo">{p.mesa_id ? <span className="badge mesa">Mesa {p.mesa_id}</span> : <span className="badge delivery">Delivery</span>}</td>
                <td data-label="Detalle">{renderDetallePedido(p)}</td>
                <td data-label="Fecha">{new Date(p.fecha_creacion).toLocaleTimeString()}</td>
                <td data-label="Estado"><span className="badge listo">{p.estado}</span></td>
                <td data-label="Total a cobrar"><strong className="price">Bs. {parseFloat(p.total).toFixed(2)}</strong></td>
                <td data-label="Acción">
                  <div className="btn-stack">
                    {p.mesa_id && !p.cerrado && !['PAGADO', 'CANCELADO', 'CERRADO'].includes(p.estado) && (
                      <button className="btn btn-secondary" onClick={() => navigate(`/pedidos/${p.id}/consumo-caja`)}>
                        Agregar consumo
                      </button>
                    )}
                    <button className="btn btn-primary" onClick={() => navigate(`/pagos/seleccionar/${p.id}`)}>
                      Procesar pago
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {pedidosCobrar.length === 0 && (
              <tr>
                <td colSpan="7" className="empty-row">No hay pedidos listos para cobrar en este momento.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </section>
    </div>
  );
};

export default CajaListado;
