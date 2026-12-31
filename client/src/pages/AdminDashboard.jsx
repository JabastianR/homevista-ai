import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export default function AdminDashboard() {
  const [builders, setBuilders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [report, setReport] = useState(null);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [b, r, rep] = await Promise.all([api('/admin/builders'), api('/admin/requests'), api('/reports/admin')]);
      setBuilders(b.builders || []);
      setRequests(r.requests || []);
      setReport(rep);
    } catch (e) { setMsg(e.message || 'Unable to load admin dashboard.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function verify(id, verified) {
    try { await api(`/admin/builders/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ verified }) }); setMsg('Builder verification updated.'); load(); }
    catch (e) { setMsg(e.message || 'Unable to update verification.'); }
  }

  return <main className="page-shell">
    <section className="mx-auto max-w-7xl px-6 py-12">
      <p className="section-tag">Admin Dashboard</p>
      <h1 className="serif mt-3 text-5xl font-bold">Operations Console</h1>
      {loading && <div className="mt-6 rounded-2xl bg-white p-5 text-slate-600 shadow-sm">Loading companies and requests...</div>}
      {msg && <div className="mt-6 rounded-2xl bg-wine-50 p-5 text-wine-900">{msg}</div>}

      {report?.totals && <div className="mt-8 grid gap-6"><div className="grid gap-4 md:grid-cols-5"><Metric label="Total Users" value={report.totals.totalUsers}/><Metric label="Total Builders" value={report.totals.totalBuilders}/><Metric label="Verified Builders" value={report.totals.verifiedBuilders}/><Metric label="Total Designs" value={report.totals.totalDesigns}/><Metric label="Total Requests" value={report.totals.totalRequests}/></div><div className="grid gap-6 lg:grid-cols-2"><section className="card p-7"><h2 className="serif text-3xl font-bold">Popular House Types</h2><div className="mt-4 h-64"><ResponsiveContainer><BarChart data={report.popularHouseTypes || []}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="value" fill="#6f1f1f" radius={[8,8,0,0]}/></BarChart></ResponsiveContainer></div></section><section className="card p-7"><h2 className="serif text-3xl font-bold">Request Status Distribution</h2><div className="mt-4 h-64"><ResponsiveContainer><PieChart><Pie data={report.statusDistribution || []} dataKey="value" outerRadius={90} label>{(report.statusDistribution || []).map((_, i) => <Cell key={i} fill={['#6f1f1f','#8f2929','#d79494','#52627a','#111827','#ef4444'][i % 6]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div></section></div></div>}

      <div className="mt-8 card overflow-hidden"><div className="border-b p-6"><h2 className="serif text-3xl font-bold">Builder Verification</h2></div><table className="w-full min-w-[840px]"><thead className="bg-slate-50"><tr><th className="table-th">Company</th><th className="table-th">Owner</th><th className="table-th">Location</th><th className="table-th">Status</th><th className="table-th">Action</th></tr></thead><tbody>{builders.map(b => <tr key={b.id} className="border-t"><td className="table-td font-bold">{b.company_name}</td><td className="table-td">{b.profiles?.full_name || '—'}</td><td className="table-td">{b.location || '—'}</td><td className="table-td">{b.verified ? 'Verified' : 'Pending'}</td><td className="table-td"><button onClick={() => verify(b.id, !b.verified)} className="btn-primary px-4 py-2">{b.verified ? 'Revoke' : 'Verify'}</button></td></tr>)}</tbody></table>{!loading && builders.length === 0 && <div className="border-t p-8 text-center text-slate-500">No builder company registrations yet.</div>}</div>

      <div className="mt-10 card overflow-hidden"><div className="border-b p-6"><h2 className="serif text-3xl font-bold">All Builder Requests</h2><p className="mt-2 text-slate-600">Admin visibility across all customers and assigned builders.</p></div><table className="w-full min-w-[900px]"><thead className="bg-slate-50"><tr><th className="table-th">Design</th><th className="table-th">Builder</th><th className="table-th">Status</th><th className="table-th">Created</th></tr></thead><tbody>{requests.map(r => <tr key={r.id} className="border-t"><td className="table-td font-bold">{r.designs?.title || '—'}</td><td className="table-td">{r.companies?.company_name || '—'}</td><td className="table-td">{r.status}</td><td className="table-td">{new Date(r.created_at).toLocaleDateString()}</td></tr>)}</tbody></table>{!loading && requests.length === 0 && <div className="border-t p-8 text-center text-slate-500">No customer builder requests yet.</div>}</div>
    </section>
  </main>;
}
function Metric({ label, value }) { return <div className="card p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{Number(value || 0).toLocaleString()}</p></div>; }
