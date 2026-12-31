import { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { api } from '../lib/api';

const colors = ['#6f1f1f', '#8f2929', '#d79494', '#f5dddd', '#52627a', '#111827'];

export default function CustomerReports() {
  const [designs, setDesigns] = useState([]);
  const [designId, setDesignId] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  async function loadDesigns() {
    const d = await api('/designs');
    setDesigns(d.designs || []);
    return d.designs?.[0]?.id || '';
  }
  async function load(id) {
    setLoading(true);
    try {
      const selected = id || designId || await loadDesigns();
      if (selected && !designId) setDesignId(selected);
      const r = await api(`/reports/customer${selected ? `?design_id=${selected}` : ''}`);
      setReport(r);
    } catch (e) { setMsg(e.message || 'Unable to load report.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function onSelect(id) { setDesignId(id); await load(id); }
  const cost = report?.costEstimate;

  return <main className="page-shell"><section className="mx-auto max-w-7xl px-6 py-12"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="section-tag">Customer Reports</p><h1 className="serif mt-3 text-5xl font-bold">Design & Cost Reports</h1></div><select className="input w-auto py-3" value={designId} onChange={e => onSelect(e.target.value)}>{designs.map(d => <option key={d.id} value={d.id}>{d.title}</option>)}</select></div>{loading && <div className="mt-8 rounded-2xl bg-white p-5 text-slate-600 shadow-sm">Loading report...</div>}{msg && <div className="mt-8 rounded-2xl bg-wine-50 p-5 text-wine-900">{msg}</div>}{!loading && !report?.design && <div className="card mt-10 p-12 text-center text-slate-500">No saved design available for reporting.</div>}{report?.design && <div className="mt-10 grid gap-7"><div className="grid gap-6 md:grid-cols-4"><Metric label="House Type" value={report.designSummary.houseType}/><Metric label="Floors" value={report.designSummary.floors}/><Metric label="Built-up Area" value={`${Number(report.areaUtilization.builtUpArea).toLocaleString()} sq ft`}/><Metric label="Estimated Cost" value={`$${Number(cost?.estimatedCost || 0).toLocaleString()}`}/></div><section className="card p-7"><h2 className="serif text-3xl font-bold">Design Summary</h2><p className="mt-3 text-slate-600">Roof: {report.designSummary.roofType} · Interior: {report.designSummary.interiorTheme}</p><div className="mt-4 flex flex-wrap gap-2">{report.designSummary.features.map(f => <span key={f} className="admin-badge">{f}</span>)}</div></section><div className="grid gap-7 lg:grid-cols-2"><ChartCard title="Area Utilization"><ResponsiveContainer height={280}><BarChart data={report.floorPlanSummary.rooms}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name" hide/><YAxis/><Tooltip/><Bar dataKey="area" fill="#6f1f1f" radius={[8,8,0,0]}/></BarChart></ResponsiveContainer></ChartCard><ChartCard title="Budget Breakdown"><ResponsiveContainer height={280}><PieChart><Pie data={report.budgetBreakdown} dataKey="value" outerRadius={95} label>{report.budgetBreakdown.map((_, i) => <Cell key={i} fill={colors[i % colors.length]}/>)}</Pie><Tooltip formatter={v => `$${Number(v).toLocaleString()}`}/></PieChart></ResponsiveContainer></ChartCard></div><section className="card p-7"><h2 className="serif text-3xl font-bold">Floor Plan Summary</h2><div className="mt-5 grid gap-3 md:grid-cols-3">{report.floorPlanSummary.rooms.slice(0, 12).map(r => <div key={`${r.floor}-${r.name}`} className="rounded-2xl bg-slate-50 p-4"><p className="font-bold">{r.name}</p><p className="text-sm text-slate-500">Floor {r.floor} · {Math.round(r.area)} sq ft</p></div>)}</div></section><section className="card p-7"><h2 className="serif text-3xl font-bold">AI Summary</h2><p className="mt-4 whitespace-pre-wrap text-slate-700">{report.aiSummary}</p></section></div>}</section></main>;
}
function Metric({ label, value }) { return <div className="card p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value || '—'}</p></div>; }
function ChartCard({ title, children }) { return <section className="card p-7"><h2 className="serif text-3xl font-bold">{title}</h2><div className="mt-4 h-[280px]">{children}</div></section>; }
