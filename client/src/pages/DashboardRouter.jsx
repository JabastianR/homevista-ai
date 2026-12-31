import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function DashboardRouter() {
  const { profile, loading } = useAuth();
  if (loading) return <div className="page-shell flex items-center justify-center text-slate-600">Loading dashboard...</div>;
  if (!profile) return <Navigate to="/register" replace />;
  if (profile.role === 'admin') return <Navigate to="/admin" replace />;
  if (profile.role === 'builder') return <Navigate to="/builder" replace />;
  return <Navigate to="/studio" replace />;
}
