import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import Icon from './Icons';
import { clearSession, getSession, isPathAllowedForRole } from '../services/currentUser';

const NAV_ITEMS = [
  { to: '/pedidos', label: 'Pedidos', icon: 'orders' },
  { to: '/pedidos/nuevo', label: 'Nuevo pedido', icon: 'plus' },
  { to: '/productos', label: 'Catálogo', icon: 'catalog' },
  { to: '/pagos', label: 'Caja', icon: 'cash' },
  { to: '/pagos/historial', label: 'Ventas y pagos', icon: 'history' },
  { to: '/delivery', label: 'Delivery', icon: 'delivery' },
  { to: '/cliente/pedido', label: 'Pedir delivery', icon: 'user' }
];

const Layout = () => {
  const [session, setSessionState] = useState(getSession());
  const navigate = useNavigate();

  const cerrarSesion = () => {
    clearSession();
    setSessionState(null);
    navigate('/login', { replace: true });
  };

  const navItems = NAV_ITEMS.filter(item => isPathAllowedForRole(session?.role, item.to));

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand-block">
          <span className="brand-mark">LC</span>
          <div>
            <h2>Los Chuños</h2>
            <small>Operación restaurante</small>
          </div>
        </div>

        <div className="role-summary">
          <span>Rol activo</span>
          <strong>{session?.roleLabel}</strong>
          <small>Usuario #{session?.userId}</small>
        </div>

        <nav className="sidebar-nav" aria-label="Navegación principal">
          {navItems.map(item => (
            <NavLink key={item.to} to={item.to} end={item.to === '/pedidos' || item.to === '/pagos'} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <button className="btn logout-button" onClick={cerrarSesion}>
          <Icon name="logout" />
          Cambiar rol
        </button>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
