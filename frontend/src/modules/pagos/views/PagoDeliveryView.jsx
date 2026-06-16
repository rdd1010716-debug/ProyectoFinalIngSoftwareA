import { useEffect, useState } from 'react';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';
import { isPedidoRealtimeEvent, useRealtimeUpdates } from '../../../services/realtime';

const PagoDeliveryView = () => {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [montoRecibido, setMontoRecibido] = useState({});
  const [motivoIncidencia, setMotivoIncidencia] = useState({});

  const fetchPedidos = async () => {
    try {
      const response = await api.get('/pedidos/delivery/pendientes');
      setPedidos(response.data);
    } catch (error) {
      alert('Error al cargar pedidos de delivery: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const cargarPedidosIniciales = async () => {
      try {
        const response = await api.get('/pedidos/delivery/pendientes');
        setPedidos(response.data);
      } catch (error) {
        alert('Error al cargar pedidos de delivery: ' + (error.response?.data?.error || error.message));
      } finally {
        setLoading(false);
      }
    };

    cargarPedidosIniciales();
  }, []);

  const realtime = useRealtimeUpdates((event) => {
    if (isPedidoRealtimeEvent(event.tipo)) {
      fetchPedidos();
    }
  });

  const handlePagar = async (pedido) => {
    if (pedido.metodo_pago_seleccionado !== 'EFECTIVO') {
      alert('Este pedido no es contra entrega en efectivo.');
      return;
    }

    const recibido = montoRecibido[pedido.id];
    if (!recibido || Number(recibido) < Number(pedido.total)) {
      alert('Ingrese un monto válido y mayor o igual al total.');
      return;
    }

    try {
      const response = await api.post('/pagos/delivery', {
        pedidoId: pedido.id,
        montoRecibido: Number(recibido),
        usuarioActual: getUsuarioActual()
      });
      alert(`Pago registrado. Cambio a devolver: Bs. ${Number(response.data.cambio).toFixed(2)}`);
      setMontoRecibido({ ...montoRecibido, [pedido.id]: '' });
      fetchPedidos();
    } catch (error) {
      alert(error.response?.data?.error || 'Error al procesar el pago.');
    }
  };

  const handleConfirmarEntregaQr = async (pedido) => {
    try {
      await api.post('/pagos/delivery/entregar', {
        pedidoId: pedido.id,
        usuarioActual: getUsuarioActual()
      });
      fetchPedidos();
      alert('Entrega QR confirmada correctamente.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al confirmar entrega QR.');
    }
  };

  const handleIncidencia = async (pedido) => {
    const motivo = motivoIncidencia[pedido.id];
    if (!motivo) {
      alert('Ingrese un motivo para la incidencia.');
      return;
    }

    try {
      await api.post('/pagos/delivery/incidencia', {
        pedidoId: pedido.id,
        motivo,
        usuarioActual: getUsuarioActual()
      });
      setMotivoIncidencia({ ...motivoIncidencia, [pedido.id]: '' });
      fetchPedidos();
      alert('Incidencia registrada y notificada a caja.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al registrar incidencia.');
    }
  };

  if (loading) return <div>Cargando pedidos pendientes...</div>;

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Repartidores</div>
          <h1 className="page-title">Panel de Repartidores</h1>
          <p className="page-description">Pedidos asignados para entrega. Revisa dirección, GPS, contacto, forma de pago e incidencias.</p>
        </div>
        <span className={realtime.connected ? 'realtime-pill active' : 'realtime-pill'}>
          {realtime.connected ? 'Tiempo real activo' : 'Reconectando'}
        </span>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>Pendientes</span>
          <strong>{pedidos.length}</strong>
        </div>
        <div className="stat-card">
          <span>Efectivo</span>
          <strong>{pedidos.filter(p => p.metodo_pago_seleccionado === 'EFECTIVO').length}</strong>
        </div>
        <div className="stat-card">
          <span>QR</span>
          <strong>{pedidos.filter(p => p.metodo_pago_seleccionado === 'QR').length}</strong>
        </div>
      </div>

      <div className="cart-list">
        {pedidos.map(pedido => (
          <div
            key={pedido.id}
            className="delivery-card"
          >
            <div className="cart-list">
              <div>
                <h3>{pedido.codigo}</h3>
                <span className="badge delivery">{pedido.delivery_estado || pedido.estado}</span>
              </div>

              <div className="detail-grid">
                <div>
                  <strong>Cliente</strong>
                  <div>{pedido.cliente_nombre || 'Sin nombre'}</div>
                  <div className="muted">{pedido.cliente_telefono || 'Sin teléfono'}</div>
                </div>
                <div>
                  <strong>Pago</strong>
                  <div>{pedido.metodo_pago_seleccionado}</div>
                  {pedido.metodo_pago_seleccionado === 'QR' && (
                    <small className="muted">
                      {pedido.qr_referencia} - {pedido.qr_estado}
                    </small>
                  )}
                </div>
                <div>
                  <strong>Total</strong>
                  <div className="price">Bs. {Number(pedido.total).toFixed(2)}</div>
                  {pedido.metodo_pago_seleccionado === 'EFECTIVO' && (
                    <small className="muted">Cobrar al entregar</small>
                  )}
                </div>
              </div>

              <div>
                <strong>Dirección</strong>
                <div>{pedido.delivery_direccion || 'Sin dirección'}</div>
                <div className="muted">{pedido.delivery_referencia || 'Sin referencia adicional'}</div>
                {pedido.delivery_latitud && pedido.delivery_longitud && (
                  <a
                    href={`https://www.google.com/maps?q=${pedido.delivery_latitud},${pedido.delivery_longitud}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir ubicación GPS
                  </a>
                )}
              </div>

              {pedido.delivery_notas && (
                <div>
                  <strong>Notas del cliente</strong>
                  <div>{pedido.delivery_notas}</div>
                </div>
              )}
            </div>

            <div className="cart-list">
              {pedido.metodo_pago_seleccionado === 'EFECTIVO' && (
                <>
                  <label className="field-label">Monto recibido</label>
                  <input
                    className="form-input"
                    type="number"
                    min={pedido.total}
                    step="0.01"
                    placeholder="Monto recibido"
                    value={montoRecibido[pedido.id] || ''}
                    onChange={(e) => setMontoRecibido({ ...montoRecibido, [pedido.id]: e.target.value })}
                  />
                  <button className="btn btn-success" onClick={() => handlePagar(pedido)}>
                    Registrar Pago y Entregar
                  </button>
                </>
              )}

              {pedido.metodo_pago_seleccionado === 'QR' && pedido.qr_estado === 'CONFIRMADO' && (
                <button className="btn btn-success" onClick={() => handleConfirmarEntregaQr(pedido)}>
                  Confirmar Entrega
                </button>
              )}

              {pedido.metodo_pago_seleccionado === 'QR' && pedido.qr_estado !== 'CONFIRMADO' && (
                <div className="muted">
                  Caja debe validar el QR antes de completar la entrega.
                </div>
              )}

              <label className="field-label">Motivo de incidencia</label>
              <input className="form-input" type="text" placeholder="Motivo de no pago" value={motivoIncidencia[pedido.id] || ''} onChange={(e) => setMotivoIncidencia({ ...motivoIncidencia, [pedido.id]: e.target.value })} />
              <button className="btn btn-danger" onClick={() => handleIncidencia(pedido)}>Registrar Incidencia</button>
            </div>
          </div>
        ))}
        {pedidos.length === 0 && <p>No hay pedidos de delivery pendientes.</p>}
      </div>
    </div>
  );
};

export default PagoDeliveryView;
