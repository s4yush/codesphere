import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from './Loader';

// Waits until it is known who is visiting, so members never see the page for guests first.
export function OpenRoute() {
  const { loading } = useAuth();
  return loading ? <Loader /> : <Outlet />;
}

export default function ProtectedRoute({ children, admin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  // Without children it guards the routes nested in it.
  return children ?? <Outlet />;
}
