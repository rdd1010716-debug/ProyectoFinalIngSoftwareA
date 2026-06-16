import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../../../services/api';
import { isPedidoRealtimeEvent, useRealtimeUpdates } from '../../../services/realtime';

const HistorialPedidoView = () => {
  const { id } = useParams();
  const [historial, setHistorial] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHistorial = useCallback(async () => {
    try {
      const response = await api.get(`/pedidos/${id}/historial`);
      setHistorial(response.data);
      setError('');
    } catch {
      setError('Error al cargar el historial del pedido.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      fetchHistorial();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [fetchHistorial]);

  const realtime = useRealtimeUpdates((event) => {
    if (isPedidoRealtimeEvent(event.tipo) && String(event.payload?.pedidoId) === String(id)) {
      fetchHistorial();
    }
  });

  if (loading) return <div>Cargando historial...</div>;
  if (error) return <div style={{ color: 'var(--danger)' }}>{error}</div>;

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <h1 className="page-title">Historial del Pedido #{id}</h1>
        </div>
        <span className={realtime.connected ? 'realtime-pill active' : 'realtime-pill'}>
          {realtime.connected ? 'Tiempo real activo' : 'Reconectando'}
        </span>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Fecha y Hora</th>
              <th>Usuario</th>
              <th>Acción</th>
              <th>Estado Anterior</th>
              <th>Estado Nuevo</th>
              <th>Descripción</th>
            </tr>
          </thead>
          <tbody>
            {historial.map((registro) => (
              <tr key={registro.id}>
                <td>{new Date(registro.fecha).toLocaleString()}</td>
                <td>{registro.usuario_id}</td>
                <td>{registro.accion}</td>
                <td>{registro.estado_anterior || '-'}</td>
                <td>{registro.estado_nuevo || '-'}</td>
                <td>{registro.descripcion}</td>
              </tr>
            ))}
            {historial.length === 0 && (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>No hay historial para este pedido.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default HistorialPedidoView;
