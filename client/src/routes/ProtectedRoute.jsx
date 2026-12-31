import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function ProtectedRoute({ roles }) {
  const { session, profile, loading } = useAuth();
  const loc = useLocation();

  if (loading) return <div className="page-shell flex items-center justify-center text-slate-600">Loading secure workspace...</div>;
  if (!session) return <Navigate to="/login" state={{ from: loc }} replace />;
  if (!profile) return <Navigate to="/register" state={{ completeProfile: true }} replace />;
  if (roles && !roles.includes(profile.role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
