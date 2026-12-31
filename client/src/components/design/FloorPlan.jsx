function normalizePlan(config) {
  if (config.floorPlan || config.floor_plan) return config.floorPlan || config.floor_plan;
  const width = config.plotSize?.width || config.dimensions?.width || 50;
  const depth = config.plotSize?.depth || config.dimensions?.depth || 60;
  return {
    plot: { width, depth }, doors: [], windows: [], walls: [],
    rooms: (config.rooms || []).map(r => ({
      id: r.id, name: r.name, type: r.type, floor: r.floor || 1, color: r.color,
      position: r.position || { x: r.x || 0, z: r.z || 0 },
      size: r.size || { width: r.width || 10, depth: r.depth || 10, area: r.area || ((r.width || 10) * (r.depth || 10)) }
    }))
  };
}

export default function FloorPlan({ config }) {
  const plan = normalizePlan(config || {});
  const w = plan.plot?.width || 50;
  const d = plan.plot?.depth || 60;
  const floors = [...new Set((plan.rooms || []).map(r => r.floor || 1))].sort((a, b) => a - b);

  return <div className="space-y-5 p-5">
    {floors.map(floor => <div key={floor} className="rounded-3xl border border-line bg-slate-50 p-4">
      <div className="mb-3 flex items-center justify-between"><h4 className="font-bold">Floor {floor}</h4><span className="text-xs text-slate-500">{plan.rooms.filter(r => (r.floor || 1) === floor).length} rooms</span></div>
      <div className="relative h-[330px]">
        <svg viewBox={`${-w / 2 - 4} ${-d / 2 - 4} ${w + 8} ${d + 8}`} className="h-full w-full rounded-2xl bg-white">
          <rect x={-w / 2} y={-d / 2} width={w} height={d} fill="#fff" stroke="#6f1f1f" strokeWidth="1" />
          {(plan.rooms || []).filter(r => (r.floor || 1) === floor).map(r => <g key={r.id}>
            <rect x={r.position.x - r.size.width / 2} y={r.position.z - r.size.depth / 2} width={r.size.width} height={r.size.depth} fill={r.color || '#eee'} stroke="#171717" strokeWidth="0.42" />
            <text x={r.position.x} y={r.position.z - 1} textAnchor="middle" fontSize="2.1" fill="#111827">{r.name}</text>
            <text x={r.position.x} y={r.position.z + 2.2} textAnchor="middle" fontSize="1.5" fill="#52627a">{Math.round(r.size.area)} sq ft</text>
          </g>)}
          {(plan.doors || []).filter(x => x.floor === floor).map((door, i) => <circle key={door.id} cx={-w / 2 + 3 + (i * 5) % Math.max(5, w - 6)} cy={d / 2 - 1.5} r="1" fill="#6f1f1f" />)}
          {(plan.windows || []).filter(x => x.floor === floor).map((win, i) => <rect key={win.id} x={-w / 2 + 4 + (i * 8) % Math.max(8, w - 8)} y={-d / 2 - .8} width="5" height="1" fill="#9db2ce" />)}
        </svg>
      </div>
    </div>)}
    {!floors.length && <div className="rounded-2xl bg-slate-50 p-6 text-center text-slate-500">No floor plan rooms available.</div>}
  </div>;
}
