import { Navigate, useLocation } from 'react-router-dom';
import { getHomeForRole, getSession, isPathAllowedForRole } from '../services/currentUser';

const ProtectedRoute = ({ children }) => {
  const location = useLocation();
  const session = getSession();

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!isPathAllowedForRole(session.role, location.pathname)) {
    return <Navigate to={getHomeForRole(session.role)} replace />;
  }

  return children;
};

export default ProtectedRoute;
