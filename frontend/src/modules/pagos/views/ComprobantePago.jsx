import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../../services/api';

const ComprobantePago = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pago, setPago] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchComprobante = async () => {
      try {
        const res = await api.get(`/pagos/${id}/comprobante`);
        setPago(res.data);
      } catch {
        setError('Error al cargar el comprobante.');
      } finally {
        setLoading(false);
      }
    };

    fetchComprobante();
  }, [id]);

  if (loading) return <div>Cargando comprobante...</div>;
  if (error) return <div className="glass-card"><h2>Error</h2><p>{error}</p><button className="btn" onClick={() => navigate('/pedidos')}>Volver</button></div>;
  if (!pago) return null;

  const pedido = pago.Pedido;
  const detalles = pedido?.detalles || [];

  return (
    <div className="glass-card" style={{ maxWidth: '480px', margin: '0 auto' }}>
      <div id="ticket-print-area" style={{ background: '#fff', color: '#000', padding: '1.5rem', borderRadius: '4px', fontFamily: 'monospace' }}>
        <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: '1rem', marginBottom: '1rem' }}>
          <h2 style={{ margin: 0 }}>Los Chuños</h2>
          <p style={{ margin: '0.25rem 0' }}>Comprobante de Pago</p>
          <p style={{ margin: 0 }}>{new Date(pago.fecha_pago).toLocaleString()}</p>
        </div>

        <p><strong>Pago:</strong> #{pago.id}</p>
        <p><strong>Pedido:</strong> {pedido?.codigo}</p>
        <p><strong>Método:</strong> {pago.metodo_pago}</p>
        {pago.metodo_pago === 'EFECTIVO' && <p><strong>Cambio:</strong> Bs. {Number(pago.cambio).toFixed(2)}</p>}

        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '1rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #000' }}>
              <th style={{ textAlign: 'left' }}>Cant</th>
              <th style={{ textAlign: 'left' }}>Producto</th>
              <th style={{ textAlign: 'right' }}>Subt</th>
            </tr>
          </thead>
          <tbody>
            {detalles.map(detalle => (
              <tr key={detalle.id}>
                <td>{detalle.cantidad}</td>
                <td>{detalle.nombre_producto}</td>
                <td style={{ textAlign: 'right' }}>Bs. {Number(detalle.subtotal).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ borderTop: '1px dashed #000', paddingTop: '1rem', marginTop: '1rem', textAlign: 'right' }}>
          {Number(pago.descuento) > 0 && (
            <>
              <p>Subtotal: Bs. {Number(pedido?.total || 0).toFixed(2)}</p>
              <p>Descuento {pago.promocion_aplicada}: -Bs. {Number(pago.descuento).toFixed(2)}</p>
            </>
          )}
          <h3>Total pagado: Bs. {Number(pago.monto_total).toFixed(2)}</h3>
        </div>

        {pago.factura && (
          <div style={{ borderTop: '1px dashed #000', paddingTop: '1rem', marginTop: '1rem' }}>
            <p><strong>Factura:</strong> {pago.factura.numero_factura}</p>
            <p><strong>NIT/CI:</strong> {pago.factura.nit_ci}</p>
            <p><strong>Razón social:</strong> {pago.factura.razon_social}</p>
            <p><strong>QR fiscal:</strong> {pago.factura.qr_fiscal || '-'}</p>
            <p><strong>Entrega:</strong> {pago.factura.canal_entrega || 'IMPRESIÓN'}</p>
            {pago.factura.email_cliente && <p><strong>Correo:</strong> {pago.factura.email_cliente}</p>}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '2rem' }}>
        <button className="btn" onClick={() => navigate('/pedidos')}>Pedidos</button>
        <button className="btn btn-primary" onClick={() => window.print()}>Imprimir</button>
      </div>
    </div>
  );
};

export default ComprobantePago;
