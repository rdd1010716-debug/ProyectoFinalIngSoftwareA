import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import api from '../../../services/api';
import { getUsuarioActual } from '../../../services/currentUser';

const METODOS = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'QR', label: 'Pago con QR' }
];

const SeleccionarPago = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [pedido, setPedido] = useState(null);
  const [loading, setLoading] = useState(true);
  const [metodo, setMetodo] = useState('EFECTIVO');
  const [montoRecibido, setMontoRecibido] = useState('');
  const [codigoPromocion, setCodigoPromocion] = useState('');
  const [promocionAplicada, setPromocionAplicada] = useState(null);
  const [referenciaQr, setReferenciaQr] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [estadoQr, setEstadoQr] = useState('CONFIRMADO');
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    const cargarPedidoInicial = async () => {
      try {
        const res = await api.get(`/pedidos/${id}/estado`);
        setPedido(res.data);
        setMetodo(res.data.metodo_pago_seleccionado === 'QR' ? 'QR' : 'EFECTIVO');
      } catch (error) {
        alert('Error al cargar pedido para pago: ' + (error.response?.data?.error || error.message));
        navigate('/pedidos');
      } finally {
        setLoading(false);
      }
    };

    cargarPedidoInicial();
  }, [id, navigate]);

  const totalConDescuento = useMemo(() => {
    if (!pedido) return 0;
    const total = Number(pedido.total);
    if (!promocionAplicada) return total;
    return Number((total - (total * promocionAplicada.porcentaje / 100)).toFixed(2));
  }, [pedido, promocionAplicada]);

  const generarReferenciaQr = useCallback(() => {
    if (!pedido) return '';
    return `QR-${pedido.codigo}-${Date.now()}`.replace(/[^A-Z0-9-]/gi, '').toUpperCase();
  }, [pedido]);

  useEffect(() => {
    const prepararQr = async () => {
      if (!pedido || metodo !== 'QR') {
        setQrDataUrl('');
        return;
      }

      const referencia = referenciaQr || generarReferenciaQr();
      if (!referenciaQr) setReferenciaQr(referencia);

      const payload = {
        comercio: 'Los Chuños',
        pedido: pedido.codigo,
        monto: totalConDescuento,
        moneda: 'BOB',
        referencia
      };

      const dataUrl = await QRCode.toDataURL(JSON.stringify(payload), {
        margin: 1,
        width: 220,
        color: {
          dark: '#0f172a',
          light: '#ffffff'
        }
      });
      setQrDataUrl(dataUrl);
    };

    prepararQr().catch(() => setQrDataUrl(''));
  }, [generarReferenciaQr, pedido, metodo, referenciaQr, totalConDescuento]);

  const validarPromocion = async () => {
    try {
      const res = await api.post('/pagos/promociones/validar', { codigo: codigoPromocion.trim() });
      setPromocionAplicada(res.data);
      alert(`Promoción aplicada: ${res.data.porcentaje}%`);
    } catch (error) {
      setPromocionAplicada(null);
      alert(error.response?.data?.error || 'Error al validar promoción.');
    }
  };

  const confirmarPago = async () => {
    setProcesando(true);
    try {
      const usuarioActual = getUsuarioActual();
      let response;

      if (pedido.metodo_pago_seleccionado !== metodo) {
        await api.post('/pagos/seleccionar-metodo', {
          pedidoId: Number(id),
          metodoPago: metodo,
          usuarioActual
        });
      }

      if (metodo === 'EFECTIVO') {
        response = await api.post('/pagos/efectivo', {
          pedidoId: Number(id),
          montoRecibido: Number(montoRecibido),
          codigoPromocion: promocionAplicada?.codigo,
          usuarioActual
        });
      } else {
        response = await api.post('/pagos/qr', {
          pedidoId: Number(id),
          transaccionQR: referenciaQr.trim(),
          estadoTransaccion: estadoQr,
          codigoPromocion: promocionAplicada?.codigo,
          usuarioActual
        });
      }

      navigate(`/pagos/comprobante/${response.data.pago.id}`);
    } catch (error) {
      alert(error.response?.data?.error || 'Error al registrar pago.');
    } finally {
      setProcesando(false);
    }
  };

  if (loading) return <div>Cargando información del pedido...</div>;

  if (!pedido || Number(pedido.total) <= 0) {
    return (
      <div className="glass-card">
        <h2>Error</h2>
        <p className="page-description">El pedido no tiene un monto total calculado válido.</p>
        <button className="btn btn-secondary" onClick={() => navigate('/pedidos')}>Volver a pedidos</button>
      </div>
    );
  }

  if (!['LISTO', 'ENTREGADO', 'CERRADO'].includes(pedido.estado)) {
    return (
      <div className="glass-card">
        <h2>Atención</h2>
        <p className="page-description">El pedido {pedido.codigo} está en estado {pedido.estado}. Debe estar LISTO, ENTREGADO o CERRADO para ser cobrado.</p>
        <button className="btn btn-secondary" onClick={() => navigate('/pedidos')}>Volver a pedidos</button>
      </div>
    );
  }

  return (
    <div className="glass-card">
      <div className="page-header">
        <div>
          <div className="page-kicker">Caja</div>
          <h1 className="page-title">Registrar Pago</h1>
          <p className="page-description">Confirma promoción, método de pago y comprobante del pedido.</p>
        </div>
      </div>

      <div className="split-workspace">
        <section>
          <div className="stats-grid">
            <div className="stat-card">
              <span>Pedido</span>
              <strong>{pedido.codigo}</strong>
            </div>
            <div className="stat-card">
              <span>Estado</span>
              <strong>{pedido.estado}</strong>
            </div>
            <div className="stat-card">
              <span>Total original</span>
              <strong>Bs. {Number(pedido.total).toFixed(2)}</strong>
            </div>
            <div className="stat-card">
              <span>Total a cobrar</span>
              <strong>Bs. {totalConDescuento.toFixed(2)}</strong>
            </div>
          </div>

          <div className="surface-panel">
            <h2>Promoción</h2>
            {promocionAplicada && (
              <p className="page-description">Aplicada: {promocionAplicada.codigo} (-{promocionAplicada.porcentaje}%).</p>
            )}
            <div className="toolbar-row">
              <div className="form-group">
                <label>Código promoción</label>
                <input className="form-input" value={codigoPromocion} onChange={(e) => setCodigoPromocion(e.target.value)} placeholder="Ej: PROMO10" disabled={Boolean(promocionAplicada)} />
              </div>
              <button className="btn btn-secondary" onClick={validarPromocion} disabled={!codigoPromocion || Boolean(promocionAplicada)}>Aplicar promoción</button>
              {promocionAplicada && <button className="btn btn-danger" onClick={() => setPromocionAplicada(null)}>Quitar</button>}
            </div>
          </div>
        </section>

        <aside className="side-panel">
          <h2>Método de pago</h2>
          <div className="form-row">
            {METODOS.map(item => (
              <button key={item.value} type="button" className={metodo === item.value ? 'btn btn-primary' : 'btn btn-secondary'} onClick={() => setMetodo(item.value)}>
                {item.label}
              </button>
            ))}
          </div>

          {metodo === 'EFECTIVO' ? (
            <div className="form-group">
              <label>Monto recibido</label>
              <input className="form-input" type="number" min="0" step="0.01" value={montoRecibido} onChange={(e) => setMontoRecibido(e.target.value)} />
            </div>
          ) : (
            <div className="cart-list">
              <div className="qr-preview">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Código QR de pago" />
                ) : (
                  <div className="qr-placeholder">Generando QR</div>
                )}
                <p>QR generado para el pedido {pedido.codigo}</p>
              </div>
              <div className="form-group">
                <label>Referencia QR</label>
                <input className="form-input" value={referenciaQr} readOnly />
              </div>
              <button className="btn btn-secondary" type="button" onClick={() => setReferenciaQr(generarReferenciaQr())}>
                Regenerar QR
              </button>
              <div className="form-group">
                <label>Estado pasarela</label>
                <select className="form-input" value={estadoQr} onChange={(e) => setEstadoQr(e.target.value)}>
                  <option value="CONFIRMADO">CONFIRMADO</option>
                  <option value="PENDIENTE">PENDIENTE</option>
                  <option value="RECHAZADO">RECHAZADO</option>
                </select>
              </div>
            </div>
          )}

          <div className="btn-stack">
            <button className="btn btn-secondary" onClick={() => navigate('/pedidos')}>Cancelar</button>
            <button className="btn btn-success" onClick={confirmarPago} disabled={procesando}>
              {procesando ? 'Registrando...' : 'Registrar pago'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default SeleccionarPago;
