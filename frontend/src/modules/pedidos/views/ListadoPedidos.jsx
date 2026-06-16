import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../../../components/Icons';
import api from '../../../services/api';
import { getSession, getUsuarioActual, isPathAllowedForRole } from '../../../services/currentUser';
import { isPedidoRealtimeEvent, useRealtimeUpdates } from '../../../services/realtime';

const TRANSICIONES_POR_ROL = {
  cocina: {
    REGISTRADO: ['EN_PREPARACION'],
    ENVIADO_COCINA: ['EN_PREPARACION'],
    EN_PREPARACION: ['LISTO']
  },
  mesero: {
    LISTO: ['ENTREGADO']
  },
  administrador: {
    REGISTRADO: ['ENVIADO_COCINA', 'EN_PREPARACION', 'CANCELADO'],
    ENVIADO_COCINA: ['EN_PREPARACION', 'CANCELADO'],
    EN_PREPARACION: ['LISTO', 'CANCELADO'],
    LISTO: ['ENTREGADO', 'CANCELADO']
  }
};

const ESTADOS_SIN_CONSUMO = ['CERRADO', 'CANCELADO', 'PAGADO', 'INCIDENCIA'];

const esPedidoDelivery = (pedido) => (
  pedido.codigo?.startsWith('DEL-') ||
  (pedido.delivery_estado && pedido.delivery_estado !== 'NO_APLICA') ||
  Boolean(pedido.delivery_direccion || pedido.cliente_nombre)
);

const esPedidoFinalizadoParaVista = (pedido) => (
  ESTADOS_SIN_CONSUMO.includes(pedido.estado) ||
  (esPedidoDelivery(pedido) && pedido.estado === 'ENTREGADO')
);

const estaEnColaDespacho = (pedido) => (
  esPedidoDelivery(pedido) &&
  !esPedidoFinalizadoParaVista(pedido) &&
  !['ASIGNADO', 'EN_RUTA', 'ENTREGADO', 'INCIDENCIA'].includes(pedido.delivery_estado)
);

const esIncidenciaDelivery = (pedido) => (
  esPedidoDelivery(pedido) &&
  (pedido.estado === 'INCIDENCIA' || pedido.delivery_estado === 'INCIDENCIA')
);

const renderDetallePedido = (pedido, options = {}) => {
  const detalles = pedido.detalles || [];
  if (detalles.length === 0) {
    return <span style={{ color: 'var(--text-muted)' }}>Sin detalle cargado</span>;
  }

  const { puedeGestionarCocina, actualizandoDetalleId, onCambiarEstadoDetalle } = options;

  return (
    <div className="order-detail-list">
      {detalles.map(detalle => (
        <div className="order-detail-item" key={detalle.id || `${pedido.id}-${detalle.producto_id}-${detalle.nombre_producto}`}>
          <div className="order-detail-main">
            <span><strong>{detalle.cantidad}x</strong> {detalle.nombre_producto}</span>
            <span>Bs. {Number(detalle.subtotal).toFixed(2)}</span>
          </div>
          {detalle.requiere_cocina ? (
            <div className="kitchen-line">
              <span className="badge kitchen">{detalle.estado_cocina || 'REGISTRADO'}</span>
              {puedeGestionarCocina && !['LISTO', 'ENTREGADO'].includes(detalle.estado_cocina) && (
                <button
                  className="mini-btn"
                  disabled={actualizandoDetalleId === detalle.id}
                  onClick={() => onCambiarEstadoDetalle(detalle.id, 'EN_PREPARACION')}
                >
                  Preparar
                </button>
              )}
              {puedeGestionarCocina && detalle.estado_cocina !== 'LISTO' && detalle.estado_cocina !== 'ENTREGADO' && (
                <button
                  className="mini-btn success"
                  disabled={actualizandoDetalleId === detalle.id}
                  onClick={() => onCambiarEstadoDetalle(detalle.id, 'LISTO')}
                >
                  Listo
                </button>
              )}
              {puedeGestionarCocina && detalle.estado_cocina === 'LISTO' && (
                <button
                  className="mini-btn"
                  disabled={actualizandoDetalleId === detalle.id}
                  onClick={() => onCambiarEstadoDetalle(detalle.id, 'ENTREGADO')}
                >
                  Entregado
                </button>
              )}
            </div>
          ) : (
            <span className="kitchen-note">No requiere cocina</span>
          )}
        </div>
      ))}
    </div>
  );
};

const ListadoPedidos = () => {
  const [pedidos, setPedidos] = useState([]);
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [loading, setLoading] = useState(true);
  const [actualizandoId, setActualizandoId] = useState(null);
  const [actualizandoDetalleId, setActualizandoDetalleId] = useState(null);
  const navigate = useNavigate();
  const session = getSession();
  const role = session?.role;

  const can = (path) => isPathAllowedForRole(role, path);
  const puedeActualizarEstado = ['cocina', 'mesero', 'administrador'].includes(role);
  const estadosDisponiblesPara = (estadoActual) => TRANSICIONES_POR_ROL[role]?.[estadoActual] || [];
  const pedidosVisiblesPorRol = role === 'despachador'
    ? pedidos.filter(p => estaEnColaDespacho(p) || esIncidenciaDelivery(p))
    : pedidos;
  const totalMesas = pedidosVisiblesPorRol.filter(p => !esPedidoDelivery(p)).length;
  const totalDelivery = pedidosVisiblesPorRol.filter(esPedidoDelivery).length;
  const pedidosFiltrados = role === 'despachador'
    ? pedidosVisiblesPorRol
    : filtroTipo === 'MESA'
      ? pedidosVisiblesPorRol.filter(p => !esPedidoDelivery(p))
      : filtroTipo === 'DELIVERY'
        ? pedidosVisiblesPorRol.filter(esPedidoDelivery)
        : pedidosVisiblesPorRol;
  const registrados = pedidosFiltrados.filter(p => p.estado === 'REGISTRADO');
  const enProceso = pedidosFiltrados.filter(p => p.estado !== 'REGISTRADO' && !esPedidoFinalizadoParaVista(p));
  const finalizados = pedidosFiltrados.filter(esPedidoFinalizadoParaVista);
  const seccionesPedidos = [
    {
      key: 'registrados',
      titulo: 'Pedidos registrados',
      descripcion: 'Primera fase. Estos son los únicos pedidos que pueden modificarse.',
      pedidos: registrados,
      modo: 'registrado'
    },
    {
      key: 'proceso',
      titulo: 'Pedidos en proceso',
      descripcion: 'Pedidos que ya pasaron a cocina, preparación, listo, entregado o delivery.',
      pedidos: enProceso,
      modo: 'proceso'
    },
    {
      key: 'finalizados',
      titulo: role === 'despachador' ? 'Incidencias de delivery' : 'Pedidos finalizados',
      descripcion: role === 'despachador'
        ? 'Pedidos reportados por repartidor con problema de entrega o pago. Revisa el historial para coordinar la solución.'
        : 'Pedidos cerrados. Solo queda consultar el historial.',
      pedidos: finalizados,
      modo: 'finalizado'
    }
  ];

  const totalRegistrados = pedidosVisiblesPorRol.filter(p => p.estado === 'REGISTRADO').length;
  const totalEnProceso = pedidosVisiblesPorRol.filter(p => p.estado !== 'REGISTRADO' && !esPedidoFinalizadoParaVista(p)).length;
  const totalFinalizados = pedidosVisiblesPorRol.filter(esPedidoFinalizadoParaVista).length;

  const fetchPedidos = async () => {
    try {
      const res = await api.get('/pedidos');
      setPedidos(res.data);
    } catch (error) {
      alert('Error al cargar pedidos: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const realtime = useRealtimeUpdates((event) => {
    if (isPedidoRealtimeEvent(event.tipo)) {
      fetchPedidos();
    }
  });

  useEffect(() => {
    const cargarPedidosIniciales = async () => {
      try {
        const res = await api.get('/pedidos');
        setPedidos(res.data);
      } catch (error) {
        alert('Error al cargar pedidos: ' + (error.response?.data?.error || error.message));
      } finally {
        setLoading(false);
      }
    };

    cargarPedidosIniciales();
  }, []);

  const actualizarEstado = async (pedidoId, nuevoEstado) => {
    setActualizandoId(pedidoId);
    try {
      await api.put(`/pedidos/${pedidoId}/estado`, {
        nuevoEstado,
        usuarioActual: getUsuarioActual()
      });
      await fetchPedidos();
    } catch (error) {
      alert('Error al actualizar estado: ' + (error.response?.data?.error || error.message));
    } finally {
      setActualizandoId(null);
    }
  };

  const notificarCocina = async (pedidoId) => {
    try {
      const res = await api.post(`/pedidos/${pedidoId}/notificar-cocina`, {
        usuarioActual: getUsuarioActual()
      });
      alert(res.data.message);
      await fetchPedidos();
    } catch (error) {
      alert(error.response?.data?.error || 'Error al notificar a cocina.');
    }
  };

  const reintentarCocina = async (pedidoId) => {
    try {
      const res = await api.post(`/pedidos/${pedidoId}/reintentar-cocina`, {
        usuarioActual: getUsuarioActual()
      });
      alert(res.data.message);
      await fetchPedidos();
    } catch (error) {
      alert(error.response?.data?.error || 'Error al reintentar cocina.');
    }
  };

  const enviarADelivery = async (pedidoId) => {
    setActualizandoId(pedidoId);
    try {
      await api.post(`/pedidos/${pedidoId}/asignar-delivery`, {
        usuarioActual: getUsuarioActual(),
        repartidorId: 4
      });
      await fetchPedidos();
      alert('Pedido enviado al panel del repartidor.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al enviar el pedido a delivery.');
    } finally {
      setActualizandoId(null);
    }
  };

  const actualizarEstadoDetalle = async (detalleId, nuevoEstado) => {
    setActualizandoDetalleId(detalleId);
    try {
      await api.put(`/pedidos/detalles/${detalleId}/estado-cocina`, {
        nuevoEstado,
        usuarioActual: getUsuarioActual()
      });
      await fetchPedidos();
    } catch (error) {
      alert(error.response?.data?.error || 'Error al actualizar el plato en cocina.');
    } finally {
      setActualizandoDetalleId(null);
    }
  };

  const badgeClass = (estado) => {
    if (estado === 'REGISTRADO') return 'badge registrado';
    if (estado === 'EN_PREPARACION') return 'badge preparacion';
    if (estado === 'LISTO') return 'badge listo';
    if (estado === 'ENTREGADO') return 'badge listo';
    if (estado === 'PAGADO') return 'badge pagado';
    if (estado === 'CANCELADO') return 'badge cancelado';
    if (estado === 'INCIDENCIA') return 'badge cancelado';
    return 'badge';
  };

  const renderPedidoRow = (p, modo) => {
    const finalizado = modo === 'finalizado';
    const registrado = modo === 'registrado';
    const estadosDisponibles = estadosDisponiblesPara(p.estado);

    return (
      <tr key={p.id}>
        <td data-label="Código"><strong>{p.codigo}</strong></td>
        <td data-label="Mesa / Tipo">
          {esPedidoDelivery(p) ? (
            <span className="badge delivery">Delivery</span>
          ) : (
            <span className="badge mesa">{p.mesa_id ? `Mesa ${p.mesa_id}` : 'Mesa'}</span>
          )}
        </td>
        <td data-label="Detalle">
          {renderDetallePedido(p, {
            puedeGestionarCocina: role === 'cocina' || role === 'administrador',
            actualizandoDetalleId,
            onCambiarEstadoDetalle: actualizarEstadoDetalle
          })}
        </td>
        <td data-label="Fecha">{new Date(p.fecha_creacion).toLocaleString()}</td>
        <td data-label="Estado">
          <span className={badgeClass(p.estado)}>{p.estado}</span>
          {!finalizado && puedeActualizarEstado && estadosDisponibles.length > 0 && (
            <select
              className="form-input"
              aria-label={`Cambiar estado de ${p.codigo}`}
              value=""
              disabled={actualizandoId === p.id || !puedeActualizarEstado}
              onChange={(e) => actualizarEstado(p.id, e.target.value)}
            >
              <option value="" disabled>Cambiar estado</option>
              {estadosDisponibles.map(estado => (
                <option key={estado} value={estado}>{estado}</option>
              ))}
            </select>
          )}
        </td>
        <td data-label="Total"><span className="price">Bs. {parseFloat(p.total).toFixed(2)}</span></td>
        <td data-label="Acciones">
          <div className="btn-stack">
            {registrado && can('/pedidos/editar/1') && (
              <button className="btn btn-secondary" onClick={() => navigate(`/pedidos/editar/${p.id}`)}>
                Modificar
              </button>
            )}
            {can('/pedidos/1/historial') && (
              <button className="btn btn-ghost" onClick={() => navigate(`/pedidos/${p.id}/historial`)}>
                Historial
              </button>
            )}
            {!finalizado && (role === 'cajero' || role === 'administrador') && (
              <>
                <button className="btn btn-secondary" onClick={() => notificarCocina(p.id)}>
                  Cocina
                </button>
                <button className="btn btn-secondary" onClick={() => reintentarCocina(p.id)}>
                  Reintentar cocina
                </button>
              </>
            )}
            {!finalizado && p.mesa_id && (
              <>
                {can('/pedidos/1/consumo-caja') && (
                  <button className="btn btn-secondary" onClick={() => navigate(`/pedidos/${p.id}/consumo-caja`)}>
                    Consumo caja
                  </button>
                )}
                {can('/pagos/cerrar-mesa/1') && (
                  <button className="btn btn-secondary" onClick={() => navigate(`/pagos/cerrar-mesa/${p.id}`)}>
                    Cerrar mesa
                  </button>
                )}
              </>
            )}
            {role === 'despachador' && esPedidoDelivery(p) && p.estado === 'LISTO' && p.delivery_estado !== 'ASIGNADO' && (
              p.metodo_pago_seleccionado === 'QR' && p.qr_estado !== 'CONFIRMADO' ? (
                <button className="btn btn-secondary" disabled>
                  QR pendiente
                </button>
              ) : (
                <button className="btn btn-success" disabled={actualizandoId === p.id} onClick={() => enviarADelivery(p.id)}>
                  Enviar a delivery
                </button>
              )
            )}
            {!finalizado && (p.estado === 'LISTO' || p.estado === 'CERRADO') && can('/pagos/seleccionar/1') && (
              <button className="btn btn-primary" onClick={() => navigate(`/pagos/seleccionar/${p.id}`)}>
                Cobrar
              </button>
            )}
          </div>
        </td>
      </tr>
    );
  };

  if (loading) return <div>Cargando pedidos...</div>;

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Operación en tiempo real</div>
          <h1 className="page-title">{role === 'despachador' ? 'Despacho de Delivery' : 'Listado de Pedidos Activos'}</h1>
          <p className="page-description">
            {role === 'despachador'
              ? 'Revisa delivery listo para despacho y las incidencias reportadas por repartidores.'
              : 'Gestiona mesa, delivery, cocina y cobro desde una vista separada por fase del pedido.'}
          </p>
        </div>
        {can('/pedidos/nuevo') && (
          <button className="btn btn-primary" onClick={() => navigate('/pedidos/nuevo')}>
            <Icon name="plus" />
            Nuevo Pedido
          </button>
        )}
        <span className={realtime.connected ? 'realtime-pill active' : 'realtime-pill'}>
          {realtime.connected ? 'Tiempo real activo' : 'Reconectando'}
        </span>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <span>Registrados</span>
          <strong>{totalRegistrados}</strong>
        </div>
        <div className="stat-card">
          <span>En proceso</span>
          <strong>{totalEnProceso}</strong>
        </div>
        <div className="stat-card">
          <span>{role === 'despachador' ? 'Incidencias' : 'Finalizados'}</span>
          <strong>{totalFinalizados}</strong>
        </div>
        <div className="stat-card">
          <span>Delivery</span>
          <strong>{totalDelivery}</strong>
        </div>
      </div>

      {role !== 'despachador' && (
      <div className="filter-bar" aria-label="Filtrar pedidos por tipo">
        <button
          type="button"
          className={filtroTipo === 'TODOS' ? 'filter-chip active' : 'filter-chip'}
          onClick={() => setFiltroTipo('TODOS')}
        >
          Todos ({pedidos.length})
        </button>
        <button
          type="button"
          className={filtroTipo === 'MESA' ? 'filter-chip mesa active' : 'filter-chip mesa'}
          onClick={() => setFiltroTipo('MESA')}
        >
          Mesa ({totalMesas})
        </button>
        <button
          type="button"
          className={filtroTipo === 'DELIVERY' ? 'filter-chip delivery active' : 'filter-chip delivery'}
          onClick={() => setFiltroTipo('DELIVERY')}
        >
          Delivery ({totalDelivery})
        </button>
      </div>
      )}

      <div className="orders-sections">
        {seccionesPedidos.map(seccion => (
          <section className="orders-section" key={seccion.key}>
            <div className="orders-section-header">
              <div>
                <h2>{seccion.titulo}</h2>
                <p>{seccion.descripcion}</p>
              </div>
              <span>{seccion.pedidos.length} pedido{seccion.pedidos.length === 1 ? '' : 's'}</span>
            </div>

            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Mesa / Tipo</th>
                    <th>Detalle</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                    <th>Total</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {seccion.pedidos.map(p => renderPedidoRow(p, seccion.modo))}
                  {seccion.pedidos.length === 0 && (
                    <tr>
                      <td colSpan="7" className="empty-row">
                        No hay pedidos en esta sección para el filtro seleccionado.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default ListadoPedidos;
