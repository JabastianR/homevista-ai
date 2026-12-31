import { Link, NavLink } from 'react-router-dom';
import Logo from '../ui/Logo';
import NotificationsBell from './NotificationsBell';
import { useAuth } from '../../contexts/AuthContext';

export default function Navbar() {
  const { session, profile, signOut } = useAuth();
  return <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-100 bg-white/95 backdrop-blur">
    <nav className="mx-auto flex h-24 max-w-7xl items-center justify-between gap-4 px-6">
      <Link to="/" className="shrink-0"><Logo /></Link>
      <div className="hidden items-center gap-6 lg:flex">
        <NavLink className="nav-link whitespace-nowrap" to="/">Home</NavLink>
        <NavLink className="nav-link whitespace-nowrap" to="/about">About</NavLink>
        <NavLink className="nav-link whitespace-nowrap" to="/builders">Builders</NavLink>
        {session && <NavLink className="nav-link whitespace-nowrap" to="/dashboard">Dashboard</NavLink>}
        {profile?.role === 'customer' && <NavLink className="nav-link whitespace-nowrap" to="/my-designs">My Designs</NavLink>}
        {profile?.role === 'customer' && <NavLink className="nav-link whitespace-nowrap" to="/requests">Requests</NavLink>}
        {profile?.role === 'customer' && <NavLink className="nav-link whitespace-nowrap" to="/reports">Reports</NavLink>}
      </div>
      <div className="flex shrink-0 items-center gap-4">
        {session ? <>
          <NotificationsBell />
          {profile?.role && <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-600 sm:inline-block">{profile.role}</span>}
          <button onClick={signOut} className="nav-link whitespace-nowrap">Sign out</button>
        </> : <>
          <Link to="/login" className="nav-link whitespace-nowrap">Sign in</Link>
          <Link to="/register" className="btn-primary whitespace-nowrap px-6 py-3">Get Started</Link>
        </>}
      </div>
    </nav>
  </header>;
}
