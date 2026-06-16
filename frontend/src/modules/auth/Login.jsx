import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROLES, getHomeForRole, setSession } from '../../services/currentUser';

const Login = () => {
  const [selectedRole, setSelectedRole] = useState('cajero');
  const navigate = useNavigate();
  const location = useLocation();

  const iniciarSesion = () => {
    const session = setSession(selectedRole);
    const requestedPath = location.state?.from;
    const destination = requestedPath && requestedPath !== '/login'
      ? requestedPath
      : getHomeForRole(session.role);

    navigate(destination, { replace: true });
  };

  return (
    <main className="login-shell">
      <section className="login-panel">
        <div className="login-header">
          <span className="badge registrado">Los Chuños</span>
          <h1>Acceso por rol</h1>
          <p>Selecciona el perfil operativo para ver solo las pantallas que corresponden a ese flujo.</p>
        </div>

        <div className="role-grid">
          {Object.entries(ROLES).map(([role, config]) => (
            <button
              key={role}
              type="button"
              className={selectedRole === role ? 'role-card selected' : 'role-card'}
              onClick={() => setSelectedRole(role)}
            >
              <strong>{config.label}</strong>
              <span>{config.description}</span>
            </button>
          ))}
        </div>

        <button className="btn btn-primary login-button" onClick={iniciarSesion}>
          Ingresar como {ROLES[selectedRole].label}
        </button>
      </section>
    </main>
  );
};

export default Login;
