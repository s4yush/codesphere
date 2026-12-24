import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from './Loader';

// Waits until it is known who is visiting, so members never see the page for guests first.
export function OpenRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader />;
  return user?.needsUsername ? <ChooseName from={location} /> : <Outlet />;
}

function ChooseName({ from }) {
  return <Navigate to={`/welcome?next=${encodeURIComponent(from.pathname + from.search)}`} replace />;
}

export default function ProtectedRoute({ children, admin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user.needsUsername && location.pathname !== '/welcome') return <ChooseName from={location} />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  // Without children it guards the routes nested in it.
  return children ?? <Outlet />;
}
