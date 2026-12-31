import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { api } from '../lib/api';

const statuses = ['New', 'Under Review', 'Accepted', 'In Progress', 'Completed', 'Rejected'];

export default function CustomerRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [review, setReview] = useState({});

  async function load() {
    setLoading(true);
    try {
      const d = await api('/requests/customer');
      setRequests(d.requests || []);
    } catch (e) { setMsg(e.message || 'Unable to load requests.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function submitReview(requestId) {
    const r = review[requestId] || { rating: 5, comment: '' };
    try {
      await api(`/requests/${requestId}/review`, { method: 'POST', body: JSON.stringify(r) });
      setMsg('Review submitted. Thank you for sharing your experience.');
      load();
    } catch (e) { setMsg(e.message || 'Unable to submit review.'); }
  }

  return <main className="page-shell">
    <section className="mx-auto max-w-7xl px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="section-tag">Customer Dashboard</p><h1 className="serif mt-3 text-5xl font-bold">Builder Requests</h1><p className="mt-3 text-slate-600">Track builder acceptance, rejection, progress, and completed projects.</p></div><Link to="/studio" className="btn-primary">Create & Submit Design</Link></div>
      {loading && <div className="mt-8 rounded-2xl bg-white p-5 text-slate-600 shadow-sm">Loading your requests...</div>}
      {msg && <div className="mt-8 rounded-2xl bg-wine-50 p-5 text-wine-900">{msg}</div>}
      {!loading && requests.length === 0 && <div className="card mt-10 p-12 text-center"><h2 className="serif text-3xl font-bold">No builder requests yet</h2><p className="mt-3 text-slate-600">Save a design, generate the estimate, select a verified builder, and submit a request.</p><Link to="/studio" className="btn-primary mt-6">Open Design Studio</Link></div>}
      <div className="mt-10 space-y-6">
        {requests.map(req => <article key={req.id} className="card p-7">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="serif text-3xl font-bold">{req.designs?.title || 'Saved Design'}</h2><p className="mt-2 text-slate-600">Builder: <b>{req.companies?.company_name}</b> · {req.companies?.location || 'Location not provided'}</p></div><span className="rounded-full bg-wine-50 px-4 py-2 text-sm font-bold text-wine-700">{req.status}</span></div>
          <StatusTimeline current={req.status} />
          {req.status === 'Completed' && !req.reviews?.length && <div className="mt-6 rounded-3xl border border-line bg-slate-50 p-5"><h3 className="font-bold">Review this builder</h3><div className="mt-4 grid gap-4 md:grid-cols-[180px,1fr,auto]"><select className="input py-3" value={review[req.id]?.rating || 5} onChange={e => setReview({ ...review, [req.id]: { ...(review[req.id] || {}), rating: Number(e.target.value) } })}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} Star{n>1?'s':''}</option>)}</select><input className="input py-3" placeholder="Share feedback..." value={review[req.id]?.comment || ''} onChange={e => setReview({ ...review, [req.id]: { ...(review[req.id] || { rating: 5 }), comment: e.target.value } })}/><button onClick={() => submitReview(req.id)} className="btn-primary py-3"><Star size={18}/> Submit Review</button></div></div>}
          {req.reviews?.length > 0 && <div className="mt-6 rounded-2xl bg-emerald-50 p-4 text-emerald-800">Review submitted: {req.reviews[0].rating} stars</div>}
        </article>)}
      </div>
    </section>
  </main>;
}

function StatusTimeline({ current }) {
  const index = statuses.indexOf(current);
  return <div className="mt-7 grid gap-2 md:grid-cols-6">{statuses.map((s, i) => <div key={s} className={`rounded-2xl p-3 text-center text-xs font-bold ${i <= index && current !== 'Rejected' ? 'bg-wine-700 text-white' : current === 'Rejected' && s === 'Rejected' ? 'bg-red-600 text-white' : 'bg-slate-50 text-slate-500'}`}>{s}</div>)}</div>;
}
