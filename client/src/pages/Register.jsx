import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Building2, ShieldCheck, User } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

const roles = [['customer', User], ['builder', Building2], ['admin', ShieldCheck]];
const dashboardByRole = { customer: '/studio', builder: '/builder', admin: '/admin' };

export default function Register() {
  const nav = useNavigate();
  const { session, profile, loading: authLoading, refresh } = useAuth();
  const [role, setRole] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('homevista_pending_onboard') || 'null');
      return saved?.role || 'customer';
    } catch { return 'customer'; }
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && session && profile) {
      nav(dashboardByRole[profile.role] || '/studio', { replace: true });
    }
  }, [authLoading, session, profile, nav]);
  const [form, setForm] = useState(() => {
    const empty = {
      full_name: '', email: '', password: '', phone: '', address: '',
      company_name: '', location: '', specialization: '', experience_years: '', description: ''
    };
    try {
      const saved = JSON.parse(localStorage.getItem('homevista_pending_onboard') || 'null');
      return saved?.form ? { ...empty, ...saved.form, password: '' } : empty;
    } catch { return empty; }
  });
  const set = (k, v) => setForm({ ...form, [k]: v });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const { data: current } = await supabase.auth.getSession();
      if (!current.session) {
        const { data, error: signUpError } = await supabase.auth.signUp({ email: form.email, password: form.password });
        if (signUpError) throw signUpError;

        if (!data.session) {
          localStorage.setItem('homevista_pending_onboard', JSON.stringify({ role, form: { ...form, password: '' } }));
          setNotice('Account created. Please confirm your email, then sign in to complete your HomeVista profile.');
          return;
        }
      }

      const onboardPayload = { ...form, email: form.email || current.session?.user?.email, role };
      await api('/profiles/onboard', { method: 'POST', body: JSON.stringify(onboardPayload) });
      localStorage.removeItem('homevista_pending_onboard');
      await refresh();
      nav(dashboardByRole[role], { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return <main className="page-shell">
    <section className="mx-auto max-w-4xl px-6 py-12 text-center">
      <h1 className="serif text-5xl font-bold">Create Your Account</h1>
      <p className="mt-3 text-lg text-slate-600">Join HomeVista as a customer, builder, or administrator</p>

      <form onSubmit={submit} className="card mt-12 p-10 text-left">
        {error && <div className="mb-7 rounded-2xl bg-red-50 p-5 text-red-700">{error}</div>}
        {notice && <div className="mb-7 rounded-2xl bg-emerald-50 p-5 text-emerald-800">{notice}</div>}

        <div className="grid gap-4 md:grid-cols-3">
          {roles.map(([r, Icon]) => <button type="button" key={r} onClick={() => setRole(r)} className={`rounded-2xl border p-7 text-center font-bold capitalize transition ${role === r ? 'border-wine-700 bg-wine-700 text-white shadow-lg' : 'border-line bg-white text-slate-800'}`}>
            <Icon className="mx-auto mb-3" />{r}
          </button>)}
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Field label="Full Name" value={form.full_name} onChange={v => set('full_name', v)} placeholder="John Doe" />
          <Field label="Email" type="email" value={form.email || session?.user?.email || ''} onChange={v => set('email', v)} placeholder="you@example.com" required={!session} />
          {!session && <Field className="md:col-span-2" label="Password" type="password" value={form.password} onChange={v => set('password', v)} placeholder="Min 6 characters" required />}
          <Field label="Phone" value={form.phone} onChange={v => set('phone', v)} placeholder="+1 234 567 890" />
          <Field label="Address" value={form.address} onChange={v => set('address', v)} placeholder="City, State" />
        </div>

        {role === 'builder' && <>
          <hr className="my-8" />
          <p className="mb-5 font-bold uppercase tracking-wider text-slate-400">Company Information</p>
          <div className="grid gap-6 md:grid-cols-2">
            <Field label="Company Name" value={form.company_name} onChange={v => set('company_name', v)} placeholder="Elite Builders Inc." required />
            <Field label="Location" value={form.location} onChange={v => set('location', v)} placeholder="Springfield, IL" required />
            <Field label="Specialization" value={form.specialization} onChange={v => set('specialization', v)} placeholder="Luxury Villas, Modern Homes" required />
            <Field label="Experience (years)" type="number" value={form.experience_years} onChange={v => set('experience_years', v)} placeholder="10" />
            <label className="md:col-span-2"><span className="label">Company Description</span><textarea className="input min-h-28" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Tell customers about your services..." /></label>
          </div>
        </>}

        <button disabled={loading} className="btn-primary mt-8 w-full disabled:cursor-not-allowed disabled:opacity-60">{loading ? 'Creating account...' : 'Create Account'} <ArrowRight /></button>
      </form>
      <p className="mt-8">Already have an account? <Link className="font-bold text-wine-700" to="/login">Sign in</Link></p>
    </section>
  </main>;
}

function Field({ label, value, onChange, type = 'text', placeholder, className = '', required }) {
  return <label className={className}><span className="label">{label}</span><input className="input" required={required ?? ['Full Name', 'Email', 'Password'].includes(label)} type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} /></label>;
}


