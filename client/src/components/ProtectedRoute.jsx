import { SkeletonScreen } from './Skeleton.jsx';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <SkeletonScreen />;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  // A temporary password must be replaced before anything else is reachable (the server enforces this too).
  if (user.mustChangePassword && location.pathname !== '/change-password') return <Navigate to="/change-password" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}
