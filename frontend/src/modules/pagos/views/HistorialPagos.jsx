import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';

const HistorialPagos = () => {
  const navigate = useNavigate();
  const [pagos, setPagos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filtros, setFiltros] = useState({ fecha_inicio: '', fecha_fin: '', metodo_pago: '' });

  useEffect(() => {
    const fetchHistorialInicial = async () => {
      setLoading(true);
      try {
        const res = await api.get('/pagos/historial');
        setPagos(res.data);
      } catch (error) {
        alert('Error al cargar historial: ' + (error.response?.data?.error || error.message));
      } finally {
        setLoading(false);
      }
    };

    fetchHistorialInicial();
  }, []);

  const fetchHistorial = async () => {
    setLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (filtros.fecha_inicio) queryParams.append('fecha_inicio', filtros.fecha_inicio);
      if (filtros.fecha_fin) queryParams.append('fecha_fin', filtros.fecha_fin);
      if (filtros.metodo_pago) queryParams.append('metodo_pago', filtros.metodo_pago);
      const res = await api.get(`/pagos/historial?${queryParams.toString()}`);
      setPagos(res.data);
    } catch (error) {
      alert('Error al cargar historial: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const emitirFactura = async (pago) => {
    const nit_ci = window.prompt('NIT/CI para la factura:');
    if (!nit_ci) return;
    const razon_social = window.prompt('Razón social:');
    if (!razon_social) return;
    const email_cliente = window.prompt('Correo electrónico para envío simulado (opcional):') || '';

    try {
      const response = await api.post('/pagos/factura', { pagoId: pago.id, nit_ci, razon_social, email_cliente });
      await fetchHistorial();
      alert('Factura emitida correctamente.');
      if (window.confirm('¿Desea abrir el comprobante para imprimir la factura?')) {
        navigate(`/pagos/comprobante/${pago.id}`);
      }
      return response.data.factura;
    } catch (error) {
      alert(error.response?.data?.error || 'Error al emitir factura.');
    }
  };

  const anularPago = async (pago) => {
    const motivo = window.prompt('Motivo de anulación:');
    if (!motivo) return;

    try {
      await api.post('/pagos/anular', {
        pagoId: pago.id,
        motivo,
        usuarioActual: getUsuarioActual()
      });
      await fetchHistorial();
      alert('Pago anulado correctamente.');
    } catch (error) {
      alert(error.response?.data?.error || 'Error al anular pago.');
    }
  };

  return (
    <div className="glass-card">
      <h1 className="page-title">Historial de Ventas y Pagos</h1>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Fecha Inicio</label>
          <input type="date" className="form-input" value={filtros.fecha_inicio} onChange={(e) => setFiltros({ ...filtros, fecha_inicio: e.target.value })} />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Fecha Fin</label>
          <input type="date" className="form-input" value={filtros.fecha_fin} onChange={(e) => setFiltros({ ...filtros, fecha_fin: e.target.value })} />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Método de Pago</label>
          <select className="form-input" value={filtros.metodo_pago} onChange={(e) => setFiltros({ ...filtros, metodo_pago: e.target.value })}>
            <option value="">Todos</option>
            <option value="EFECTIVO">Efectivo</option>
            <option value="QR">QR</option>
          </select>
        </div>
        <button className="btn btn-primary" onClick={fetchHistorial}>Filtrar</button>
      </div>

      <div className="table-container">
        {loading ? <p>Cargando datos...</p> : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Fecha</th>
                <th>Pedido</th>
                <th>Método</th>
                <th>Monto</th>
                <th>Estado</th>
                <th>Promoción</th>
                <th>Factura</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pagos.map(pago => (
                <tr key={pago.id}>
                  <td>#{pago.id}</td>
                  <td>{new Date(pago.fecha_pago).toLocaleString()}</td>
                  <td>{pago.Pedido?.codigo}</td>
                  <td>{pago.metodo_pago}</td>
                  <td>Bs. {Number(pago.monto_total).toFixed(2)}</td>
                  <td><span className={`badge ${pago.estado === 'ANULADO' ? 'cancelado' : 'pagado'}`}>{pago.estado}</span></td>
                  <td>{pago.promocion_aplicada || '-'}</td>
                  <td>{pago.factura ? pago.factura.numero_factura : '-'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button className="btn" onClick={() => navigate(`/pagos/comprobante/${pago.id}`)}>Comprobante</button>
                      {!pago.factura && pago.estado === 'CONFIRMADO' && <button className="btn btn-primary" onClick={() => emitirFactura(pago)}>Facturar</button>}
                      {pago.estado !== 'ANULADO' && <button className="btn btn-danger" onClick={() => anularPago(pago)}>Anular</button>}
                    </div>
                  </td>
                </tr>
              ))}
              {pagos.length === 0 && (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '2rem' }}>No hay resultados para los filtros seleccionados.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default HistorialPagos;
