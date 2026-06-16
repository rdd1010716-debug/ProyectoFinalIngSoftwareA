import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';

const CerrarMesaView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pedido, setPedido] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchPedido = async () => {
      try {
        const response = await api.get(`/pedidos/${id}/estado`);
        setPedido(response.data);
      } catch {
        setError('Error al cargar el pedido de la mesa.');
      } finally {
        setLoading(false);
      }
    };
    fetchPedido();
  }, [id]);

  const handleCerrarMesa = async () => {
    try {
      const response = await api.post(`/pedidos/${id}/cerrar`, {
        usuarioActual: getUsuarioActual()
      });
      alert(`Cuenta cerrada. Total a pagar: Bs. ${Number(response.data.pedido.total).toFixed(2)}`);
      navigate('/pedidos');
    } catch (err) {
      alert(err.response?.data?.error || 'Error al cerrar la mesa.');
    }
  };

  if (loading) return <div>Cargando información de la mesa...</div>;
  if (error) return <div style={{ color: 'var(--danger)' }}>{error}</div>;

  const bloqueado = pedido.estado === 'CERRADO' || pedido.estado === 'PAGADO' || pedido.cerrado;

  return (
    <div className="glass-card" style={{ maxWidth: '520px', margin: '0 auto', textAlign: 'center' }}>
      <h1 className="page-title">Cerrar Cuenta de Mesa</h1>
      <h3>Pedido {pedido.codigo}</h3>
      <p style={{ marginTop: '1rem' }}>Estado Actual: <strong>{pedido.estado}</strong></p>
      <p style={{ fontSize: '1.5rem', color: 'var(--success)', marginTop: '1rem' }}>
        Consumo Total: <strong>Bs. {Number(pedido.total).toFixed(2)}</strong>
      </p>
      <button className={bloqueado ? 'btn' : 'btn btn-danger'} onClick={handleCerrarMesa} disabled={bloqueado} style={{ marginTop: '2rem' }}>
        {bloqueado ? 'Mesa no disponible para cierre' : 'Cerrar Cuenta y Bloquear Consumos'}
      </button>
    </div>
  );
};

export default CerrarMesaView;
