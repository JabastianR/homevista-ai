import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import FloorPlan from '../components/design/FloorPlan';
import { estimateCost } from '../lib/designConfig';

export default function MyDesigns() {
  const [designs, setDesigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  async function load() {
    setLoading(true);
    try {
      const d = await api('/designs');
      setDesigns(d.designs || []);
    } catch (e) {
      setMsg(e.message || 'Unable to load your designs.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function remove(id) {
    if (!confirm('Delete this design? This also deletes its saved floor plan.')) return;
    try {
      await api(`/designs/${id}`, { method: 'DELETE' });
      setMsg('Design deleted.');
      load();
    } catch (e) {
      setMsg(e.message || 'Unable to delete design.');
    }
  }

  return <main className="page-shell">
    <section className="mx-auto max-w-7xl px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><p className="section-tag">Customer Dashboard</p><h1 className="serif mt-3 text-5xl font-bold">My Designs</h1><p className="mt-3 text-slate-600">Saved design_config JSONB and floor_plan JSONB are loaded from Supabase.</p></div>
        <Link to="/studio" className="btn-primary"><Plus size={18} /> Create Design</Link>
      </div>
      {loading && <div className="mt-8 rounded-2xl bg-white p-5 text-slate-600 shadow-sm">Loading saved designs...</div>}
      {msg && <div className="mt-8 rounded-2xl bg-wine-50 p-5 text-wine-900">{msg}</div>}
      {!loading && designs.length === 0 && <div className="card mt-10 p-12 text-center"><h2 className="serif text-3xl font-bold">No designs yet</h2><p className="mt-3 text-slate-600">Create your first villa, bungalow, duplex, apartment, townhouse, or custom house plan.</p><Link to="/studio" className="btn-primary mt-6">Start Design Studio</Link></div>}
      <div className="mt-10 grid gap-7 lg:grid-cols-2">
        {designs.map(d => {
          const cfg = d.design_config || {};
          const cost = estimateCost(cfg);
          return <article key={d.id} className="card overflow-hidden">
            <div className="grid md:grid-cols-[1fr,260px]">
              <div className="p-7"><div className="flex items-start justify-between gap-4"><div><h2 className="serif text-3xl font-bold">{d.title}</h2><p className="mt-2 text-slate-600">{cfg.houseType} · {cfg.floors} floor{cfg.floors > 1 ? 's' : ''} · {cfg.plotSize?.area?.toLocaleString()} sq ft plot</p></div><span className="admin-badge">Saved</span></div>
                <div className="mt-6 grid grid-cols-2 gap-3 text-sm"><Info label="Rooms" value={cfg.rooms?.length || 0} /><Info label="Estimate" value={`$${cost.total.toLocaleString()}`} /><Info label="Theme" value={cfg.interiorTheme || '—'} /><Info label="Roof" value={cfg.roofType || '—'} /></div>
                <div className="mt-7 flex flex-wrap gap-3"><Link to={`/studio?design=${d.id}`} className="btn-secondary px-5 py-3"><Edit3 size={17} /> Edit</Link><button onClick={() => remove(d.id)} className="btn-secondary px-5 py-3 text-red-700"><Trash2 size={17} /> Delete</button></div>
              </div>
              <div className="max-h-[280px] overflow-hidden border-l bg-slate-50"><FloorPlan config={cfg} /></div>
            </div>
          </article>;
        })}
      </div>
    </section>
  </main>;
}
function Info({ label, value }) { return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="font-bold text-slate-900">{value}</p></div>; }
