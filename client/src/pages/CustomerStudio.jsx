import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import DesignStudio from '../components/design/DesignStudio';
import { Send } from 'lucide-react';

export default function CustomerStudio() {
  const [searchParams] = useSearchParams();
  const [designs, setDesigns] = useState([]);
  const [builders, setBuilders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [selectedBuilder, setSelectedBuilder] = useState('');
  const [message, setMessage] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [designData, builderData] = await Promise.all([api('/designs'), api('/builders/public')]);
      const loadedDesigns = designData.designs || [];
      setDesigns(loadedDesigns);
      const requestedDesignId = searchParams.get('design');
      if (requestedDesignId) {
        const match = loadedDesigns.find(d => d.id === requestedDesignId);
        if (match) setSelected(match);
      }
      setBuilders(builderData.builders || []);
      if (!selectedBuilder && builderData.builders?.[0]) setSelectedBuilder(builderData.builders[0].id);
    } catch (e) {
      setMsg(e.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function save(config) {
    try {
      const body = { title: config.project.name, design_config: config, floor_plan: config.floorPlan };
      const d = await api(selected ? `/designs/${selected.id}` : '/designs', { method: selected ? 'PUT' : 'POST', body: JSON.stringify(body) });
      setSelected(d.design);
      setMsg('Design saved. This JSONB now drives floor plan, 3D, cost, AI, and builder requests.');
      await load();
    } catch (e) {
      setMsg(e.message || 'Unable to save design.');
    }
  }

  async function suggest() {
    if (!selected) return setMsg('Save a design first, then ask HomeVista AI for suggestions.');
    try {
      const d = await api(`/ai/suggestions/${selected.id}`, { method: 'POST' });
      setMsg(d.suggestions);
    } catch (e) {
      setMsg(e.message || 'AI suggestions are unavailable right now.');
    }
  }

  async function requestBuilder() {
    if (!selected) return setMsg('Save or select a design before sending a builder request.');
    if (!selectedBuilder) return setMsg('No verified builder is selected.');
    try {
      await api(`/designs/${selected.id}/request-builder`, { method: 'POST', body: JSON.stringify({ company_id: selectedBuilder, message }) });
      setMessage('');
      setMsg('Builder request sent. Track status from the Requests page.');
    } catch (e) {
      setMsg(e.message || 'Unable to send builder request.');
    }
  }

  return <main className="page-shell">
    <section className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div><p className="section-tag">Customer Dashboard</p><h1 className="serif mt-3 text-5xl font-bold">Home Design Studio</h1><p className="mt-3 text-slate-600">Save Design → Generate Cost Estimate → Select Builder → Submit Request → Track Status</p></div>
        <button onClick={suggest} className="btn-secondary">Ask Gemini AI</button>
      </div>

      {loading && <div className="mb-6 rounded-2xl bg-white p-5 text-slate-600 shadow-sm">Loading your designs and verified builders...</div>}
      {msg && <div className="mb-6 whitespace-pre-wrap rounded-2xl bg-wine-50 p-5 text-wine-900">{msg}</div>}

      <div className="mb-7 flex gap-3 overflow-x-auto">
        {designs.map(d => <button key={d.id} onClick={() => setSelected(d)} className={`rounded-full border px-5 py-2 text-sm font-bold ${selected?.id === d.id ? 'border-wine-700 bg-wine-700 text-white' : 'border-line bg-white text-slate-700'}`}>{d.title}</button>)}
        {!loading && designs.length === 0 && <span className="rounded-full border border-dashed border-line bg-white px-5 py-2 text-sm text-slate-500">No saved designs yet. Generate and save your first plan below.</span>}
      </div>

      <div className="mb-8 card p-7">
        <div className="flex flex-wrap items-end gap-4">
          <label className="min-w-[260px] flex-1"><span className="label">Verified Builder Selection</span><select className="input py-3" value={selectedBuilder} onChange={e => setSelectedBuilder(e.target.value)} disabled={!builders.length}>{builders.map(b => <option key={b.id} value={b.id}>{b.company_name} — {b.location || 'Location not provided'}</option>)}</select></label>
          <label className="min-w-[260px] flex-[2]"><span className="label">Message</span><input className="input py-3" value={message} onChange={e => setMessage(e.target.value)} placeholder="Tell the builder what you need..." /></label>
          <button onClick={requestBuilder} className="btn-primary py-3"><Send size={18} /> Send Request</button>
        </div>
        {!builders.length && <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-slate-600">No verified builders are available yet. Admin-approved builders will appear here automatically.</p>}
      </div>

      <DesignStudio key={selected?.id || 'new-design'} onSave={save} initialConfig={selected?.design_config} designId={selected?.id} />
    </section>
  </main>;
}
