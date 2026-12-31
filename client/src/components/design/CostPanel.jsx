import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis } from 'recharts';
export default function CostPanel({ cost }) {
  const data = [
    { name: 'Built-up Area Cost', value: cost.baseConstructionCost || cost.subtotal || 0 },
    { name: 'Selected Feature Costs', value: cost.selectedFeatureCosts || cost.finishes || 0 }
  ];
  const colors = ['#6f1f1f', '#d79494'];
  return <div className="card grid gap-8 p-7 lg:grid-cols-2"><div><h3 className="serif text-3xl font-bold">Cost Estimate</h3><p className="mt-2 text-slate-600">Formula: <b>{cost.formula || 'estimated_cost = built_up_area × cost_per_sqft + selected_feature_costs'}</b></p><div className="mt-6 grid grid-cols-2 gap-4"><Metric label="Built-up Area" value={`${Number(cost.area || 0).toLocaleString()} sq ft`} /><Metric label="Cost / sq ft" value={`$${Number(cost.costPerSqft || 0).toLocaleString()}`} /><Metric label="Feature Costs" value={`$${Number(cost.selectedFeatureCosts || 0).toLocaleString()}`} /><Metric label="Estimated Cost" value={`$${Number(cost.total || 0).toLocaleString()}`} /></div></div><div className="grid gap-4"><div className="h-48"><ResponsiveContainer><PieChart><Pie data={data} innerRadius={45} outerRadius={80} paddingAngle={4} dataKey="value">{data.map((_, i) => <Cell key={i} fill={colors[i]} />)}</Pie><Tooltip formatter={v => `$${Number(v).toLocaleString()}`} /></PieChart></ResponsiveContainer></div><div className="h-32"><ResponsiveContainer><BarChart data={data}><XAxis dataKey="name" hide/><YAxis hide/><Tooltip formatter={v => `$${Number(v).toLocaleString()}`} /><Bar dataKey="value" fill="#6f1f1f" radius={[8,8,0,0]} /></BarChart></ResponsiveContainer></div></div></div>;
}
function Metric({ label, value }) { return <div className="rounded-2xl bg-slate-50 p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-xl font-bold text-slate-900">{value}</p></div>; }
