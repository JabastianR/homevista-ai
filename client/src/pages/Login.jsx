import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Home, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

const dashboardByRole = { customer: '/studio', builder: '/builder', admin: '/admin' };

export default function Login() {
  const nav = useNavigate();
  const { session, profile, loading: authLoading, refresh } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && session && profile) {
      nav(dashboardByRole[profile.role] || '/studio', { replace: true });
    }
  }, [authLoading, session, profile, nav]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { error: loginError } = await supabase.auth.signInWithPassword(form);
      if (loginError) throw loginError;

      const { profile: fetchedProfile } = await api('/me');
      if (!fetchedProfile) {
        try {
          const pending = JSON.parse(localStorage.getItem('homevista_pending_onboard') || 'null');
          if (pending?.role && pending?.form?.full_name) {
            await api('/profiles/onboard', {
              method: 'POST',
              body: JSON.stringify({ ...pending.form, email: form.email, role: pending.role })
            });
            localStorage.removeItem('homevista_pending_onboard');
            const completedProfile = await refresh();
            nav(dashboardByRole[completedProfile?.role || pending.role] || '/studio', { replace: true });
            return;
          }
        } catch {
          // Fall through to /register if auto-onboard fails
        }
        await refresh();
        nav('/register', { replace: true });
        return;
      }
      await refresh();
      nav(dashboardByRole[fetchedProfile.role] || '/studio', { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return <main className="page-shell">
    <section className="mx-auto max-w-2xl px-6 py-16 text-center">
      <div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-wine-700 text-white"><Home size={38} /></div>
      <h1 className="serif mt-7 text-5xl font-bold">Welcome Back</h1>
      <p className="mt-3 text-lg text-slate-600">Sign in to your HomeVista account</p>
      <form onSubmit={submit} className="card mt-14 p-10 text-left">
        {error && <div className="mb-5 rounded-2xl bg-red-50 p-4 text-red-700">{error}</div>}
        <label className="label">Email Address</label>
        <input className="input" type="email" required placeholder="you@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        <label className="label mt-6">Password</label>
        <div className="relative">
          <input className="input pr-12" type={showPassword ? 'text' : 'password'} required placeholder="••••••••" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          <button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-4 top-3.5 text-slate-400 hover:text-slate-600" aria-label={showPassword ? 'Hide password' : 'Show password'}>
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
        <button disabled={loading} className="btn-primary mt-8 w-full disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Signing in...' : 'Sign In'} <ArrowRight /></button>
      </form>
      <p className="mt-8 text-slate-700">Don't have an account? <Link className="font-bold text-wine-700" to="/register">Get started</Link></p>
    </section>
  </main>;
}
