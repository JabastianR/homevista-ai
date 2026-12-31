import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { supabase } from '../lib/supabase';
import { Upload, XCircle, CheckCircle2 } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis } from 'recharts';

const statuses = ['New', 'Under Review', 'Accepted', 'In Progress', 'Completed', 'Rejected'];

export default function BuilderDashboard() {
  const [data, setData] = useState({ profile: null, requests: [] });
  const [portfolio, setPortfolio] = useState([]);
  const [report, setReport] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', file: null });
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [dash, port, rep] = await Promise.all([api('/requests/builder'), api('/builders/portfolio'), api('/reports/builder')]);
      setData({ profile: dash.company, requests: dash.requests || [] });
      setPortfolio(port.portfolio || []);
      setReport(rep);
    } catch (e) { setError(e.message || 'Unable to load builder dashboard.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function updateStatus(id, status) {
    try {
      await api(`/requests/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setMsg(`Request updated to ${status}. Customer has been notified.`);
      load();
    } catch (e) { setMsg(e.message || 'Unable to update request.'); }
  }

  async function uploadPortfolio(e) {
    e.preventDefault();
    if (!form.file) return setMsg('Choose a completed project image.');
    setUploading(true);
    setMsg('');
    try {
      const safeName = form.file.name.replace(/[^a-z0-9.\-_]/gi, '-').toLowerCase();
      const path = `${data.profile.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from('builder-portfolio').upload(path, form.file, { upsert: false });
      if (uploadError) throw uploadError;
      const { data: pub } = supabase.storage.from('builder-portfolio').getPublicUrl(path);
      await api('/builders/portfolio', { method: 'POST', body: JSON.stringify({ title: form.title, description: form.description, image_path: path, image_url: pub.publicUrl }) });
      setForm({ title: '', description: '', file: null });
      setMsg('Portfolio project uploaded.');
      load();
    } catch (e) { setMsg(e.message || 'Upload failed. Check Supabase Storage policies.'); }
    finally { setUploading(false); }
  }

  const verified = data.profile?.verified;

  return <main className="page-shell">
    <section className="mx-auto max-w-7xl px-6 py-12">
      <p className="section-tag">Builder Dashboard</p>
      <h1 className="serif mt-3 text-5xl font-bold">Assigned Requests</h1>
      {loading && <div className="mt-6 rounded-2xl bg-white p-5 text-slate-600 shadow-sm">Loading assigned requests and portfolio...</div>}
      {error && <div className="mt-6 rounded-2xl bg-red-50 p-5 text-red-700">{error}</div>}
      {msg && <div className="mt-6 rounded-2xl bg-wine-50 p-5 text-wine-900">{msg}</div>}

      <div className="mt-8 card p-7">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="serif text-3xl font-bold">{data.profile?.company_name || 'Builder Company'}</h2><p className="mt-2 text-slate-600">{data.profile?.specialization || 'Complete your company details during registration.'}</p></div><span className={`rounded-full px-4 py-2 text-sm font-bold ${verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{verified ? 'Verified' : 'Pending Verification'}</span></div>
        {!verified && <div className="mt-6 rounded-2xl bg-amber-50 p-5 text-amber-800">Your account is active but pending admin verification. You can log in, but customers will not see your company in builder selection until approval.</div>}
      </div>

      {report?.stats && <div className="mt-8 grid gap-6 lg:grid-cols-2"><section className="card p-7"><h2 className="serif text-3xl font-bold">Request Statistics</h2><div className="mt-5 grid grid-cols-2 gap-4"><Metric label="Total Requests" value={report.stats.totalRequests}/><Metric label="Completion Rate" value={`${report.stats.completionRate}%`}/><Metric label="Completed" value={report.stats.completedRequests}/><Metric label="Revenue Estimate" value={`$${Number(report.stats.revenueEstimate || 0).toLocaleString()}`}/></div></section><section className="card p-7"><h2 className="serif text-3xl font-bold">Status Distribution</h2><div className="mt-4 h-64"><ResponsiveContainer><PieChart><Pie data={report.statusDistribution || []} dataKey="value" outerRadius={90} label>{(report.statusDistribution || []).map((_, i) => <Cell key={i} fill={['#6f1f1f','#8f2929','#d79494','#52627a','#111827','#ef4444'][i % 6]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div></section></div>}

      <div className="mt-8 space-y-6">
        {data.requests?.map(r => <article key={r.id} className="card p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="serif text-3xl font-bold">{r.designs?.title}</h3><p className="mt-2 text-slate-600">Budget: ${Number(r.designs?.design_config?.costInputs?.baseRatePerSqFt || 0).toLocaleString()} / sq ft · Customer request received {new Date(r.created_at).toLocaleDateString()}</p></div><span className="rounded-full bg-wine-50 px-4 py-2 text-sm font-bold text-wine-700">{r.status}</span></div>
          {r.message && <p className="mt-5 rounded-2xl bg-slate-50 p-4 text-slate-700">{r.message}</p>}
          <div className="mt-6 flex flex-wrap gap-3"><button onClick={() => updateStatus(r.id, 'Accepted')} className="btn-primary px-5 py-3"><CheckCircle2 size={17}/> Accept</button><button onClick={() => updateStatus(r.id, 'Rejected')} className="btn-secondary px-5 py-3 text-red-700"><XCircle size={17}/> Reject</button><select className="input w-auto py-3" value={r.status} onChange={e => updateStatus(r.id, e.target.value)}>{statuses.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
          {r.reviews?.length > 0 && <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-emerald-800">Customer review: {r.reviews[0].rating} stars · {r.reviews[0].comment}</div>}
        </article>)}
        {!loading && !data.requests?.length && <div className="card p-10 text-center text-slate-500">No assigned requests yet. Only requests submitted to your verified company appear here.</div>}
      </div>

      <section className="mt-12 card p-7"><h2 className="serif text-3xl font-bold">Completed Project Portfolio</h2><p className="mt-2 text-slate-600">Upload completed project images with a title and description.</p><form onSubmit={uploadPortfolio} className="mt-6 grid gap-4 md:grid-cols-[1fr,1fr,auto]"><input className="input py-3" required placeholder="Project title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}/><input className="input py-3" placeholder="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}/><label className="btn-secondary cursor-pointer py-3"><Upload size={18}/> Image<input type="file" accept="image/*" className="hidden" onChange={e => setForm({ ...form, file: e.target.files?.[0] })}/></label><button disabled={uploading || !form.file} className="btn-primary md:col-span-3 disabled:opacity-50">{uploading ? 'Uploading...' : `Upload ${form.file ? form.file.name : 'Project'}`}</button></form>
        <div className="mt-8 grid gap-5 md:grid-cols-3">{portfolio.map(p => <div key={p.id} className="overflow-hidden rounded-3xl border border-line bg-white"><img src={p.image_url} className="h-44 w-full object-cover"/><div className="p-5"><h3 className="font-bold">{p.title}</h3><p className="mt-2 text-sm text-slate-600">{p.description}</p></div></div>)}{!portfolio.length && <p className="text-slate-500">No portfolio projects yet.</p>}</div>
      </section>
    </section>
  </main>;
}
function Metric({ label, value }) { return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-xl font-bold text-slate-900">{value}</p></div>; }
