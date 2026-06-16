import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './modules/auth/Login';
import ListadoPedidos from './modules/pedidos/views/ListadoPedidos';
import CrearPedido from './modules/pedidos/views/CrearPedido';
import ModificarPedido from './modules/pedidos/views/ModificarPedido';
import HistorialPedidoView from './modules/pedidos/views/HistorialPedidoView';
import NotificarConsumoCaja from './modules/pedidos/views/NotificarConsumoCaja';
import CajaListado from './modules/pagos/views/CajaListado';
import SeleccionarPago from './modules/pagos/views/SeleccionarPago';
import CerrarMesaView from './modules/pagos/views/CerrarMesaView';
import PagoDeliveryView from './modules/pagos/views/PagoDeliveryView';
import CatalogoProductos from './modules/productos/views/CatalogoProductos';
import ComprobantePago from './modules/pagos/views/ComprobantePago';
import HistorialPagos from './modules/pagos/views/HistorialPagos';
import ClienteDeliveryPedido from './modules/delivery/views/ClienteDeliveryPedido';
import { getHomeForRole, getSession } from './services/currentUser';

const HomeRedirect = () => {
  const session = getSession();
  return <Navigate to={getHomeForRole(session?.role)} replace />;
};

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<HomeRedirect />} />
          <Route path="pedidos" element={<ListadoPedidos />} />
          <Route path="pedidos/nuevo" element={<CrearPedido />} />
          <Route path="pedidos/editar/:id" element={<ModificarPedido />} />
          <Route path="pedidos/:id/consumo-caja" element={<NotificarConsumoCaja />} />
          <Route path="pedidos/:id/historial" element={<HistorialPedidoView />} />
          <Route path="productos" element={<CatalogoProductos />} />
          <Route path="pagos" element={<CajaListado />} />
          <Route path="pagos/historial" element={<HistorialPagos />} />
          <Route path="pagos/seleccionar/:id" element={<SeleccionarPago />} />
          <Route path="pagos/comprobante/:id" element={<ComprobantePago />} />
          <Route path="pagos/cerrar-mesa/:id" element={<CerrarMesaView />} />
          <Route path="delivery" element={<PagoDeliveryView />} />
          <Route path="cliente/pedido" element={<ClienteDeliveryPedido />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
