import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { api } from '../../lib/api';

export default function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const d = await api('/notifications');
      setItems(d.notifications || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []);
  const unread = items.filter(n => !n.read_at).length;

  async function markAllRead() {
    await api('/notifications/read-all', { method: 'POST' }).catch(() => {});
    load();
  }

  return <div className="relative">
    <button onClick={() => { setOpen(!open); if (!open) load(); }} className="relative rounded-full border border-line bg-white p-3 text-slate-700 hover:border-wine-500 hover:text-wine-700">
      <Bell size={19} />
      {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-wine-700 px-1 text-[10px] font-bold text-white">{unread}</span>}
    </button>
    {open && <div className="absolute right-0 top-14 z-50 w-80 overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-soft">
      <div className="flex items-center justify-between border-b p-4"><h3 className="font-bold">Notifications</h3><button onClick={markAllRead} className="text-xs font-bold text-wine-700">Mark all read</button></div>
      <div className="max-h-96 overflow-y-auto">
        {loading && <div className="p-5 text-sm text-slate-500">Loading updates...</div>}
        {!loading && items.length === 0 && <div className="p-5 text-sm text-slate-500">No request updates yet.</div>}
        {items.map(n => <div key={n.id} className={`border-b p-4 ${n.read_at ? 'bg-white' : 'bg-wine-50/60'}`}>
          <p className="text-sm font-bold text-slate-900">{n.title}</p>
          <p className="mt-1 text-sm text-slate-600">{n.message}</p>
          <p className="mt-2 text-xs text-slate-400">{new Date(n.created_at).toLocaleString()}</p>
        </div>)}
      </div>
    </div>}
  </div>;
}
