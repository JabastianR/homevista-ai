import { useEffect, useMemo, useState } from 'react';
import { createDesignConfig, defaultsForHouseType, estimateCost, FEATURE_OPTIONS, HOUSE_TYPES } from '../../lib/designConfig';
import ThreeDViewer from './ThreeDViewer';
import CostPanel from './CostPanel';
import FloorPlan from './FloorPlan';

const steps = ['House Type', 'Plot Size', 'Floors', 'Rooms', 'Features', 'Preview'];

function formFromConfig(config) {
  if (!config) {
    const d = defaultsForHouseType('Villa');
    return { name: 'My Dream Villa', houseType: 'Villa', plotWidth: d.width, plotDepth: d.depth, floors: d.floors, bedrooms: d.bedrooms, bathrooms: d.bathrooms, office: true, laundry: true, features: ['Garden', 'Parking', 'Terrace', 'Staircase'], roofType: d.roofType, interiorTheme: d.interiorTheme, baseRatePerSqFt: 230 };
  }
  return {
    name: config.project?.name || `${config.houseType || 'Home'} Design`,
    location: config.project?.location || '',
    houseType: config.houseType || 'Villa',
    plotWidth: config.plotSize?.width || 70,
    plotDepth: config.plotSize?.depth || 90,
    floors: config.floors || 1,
    bedrooms: config.rooms?.filter(r => r.type === 'bedroom').length || 3,
    bathrooms: config.rooms?.filter(r => r.type === 'bathroom').length || 2,
    office: config.rooms?.some(r => r.type === 'office') || false,
    laundry: config.rooms?.some(r => r.type === 'laundry') || false,
    features: config.features || [],
    roofType: config.roofType || defaultsForHouseType(config.houseType).roofType,
    interiorTheme: config.interiorTheme || defaultsForHouseType(config.houseType).interiorTheme,
    baseRatePerSqFt: config.costInputs?.baseRatePerSqFt || 180,
    finishMultiplier: config.costInputs?.finishMultiplier || 1.08,
    contingencyPercent: config.costInputs?.contingencyPercent || 8
  };
}

export default function DesignStudio({ onSave, initialConfig, designId, saving = false }) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(formFromConfig(initialConfig));
  const config = useMemo(() => createDesignConfig(form), [form]);
  const cost = useMemo(() => estimateCost(config), [config]);
  const validation = config.validation;

  useEffect(() => { setForm(formFromConfig(initialConfig)); setStep(0); }, [initialConfig]);

  function set(k, v) {
    const next = { ...form, [k]: v };
    if (k === 'houseType') {
      const d = defaultsForHouseType(v);
      next.plotWidth = d.width; next.plotDepth = d.depth; next.floors = d.floors; next.bedrooms = d.bedrooms; next.bathrooms = d.bathrooms; next.roofType = d.roofType; next.interiorTheme = d.interiorTheme;
      if (v === 'Apartment') next.features = ['Balcony', 'Parking'];
      if (v === 'Duplex') next.features = ['Balcony', 'Parking', 'Terrace', 'Staircase'];
      if (v === 'Bungalow') next.features = ['Garden', 'Parking'];
      if (v === 'Villa') next.features = ['Garden', 'Parking', 'Terrace', 'Staircase', 'Swimming Pool'];
      if (v === 'Townhouse') next.features = ['Balcony', 'Parking', 'Terrace', 'Staircase'];
    }
    setForm(next);
  }

  const canContinue = validation.valid;

  return <div className="space-y-8">
    <aside className="card p-8">
      <div className="flex items-start justify-between gap-4"><div><p className="section-tag">Design Studio</p><h2 className="serif mt-2 text-3xl font-bold">Create Design</h2></div><span className="admin-badge">JSON hidden</span></div>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        {steps.map((s, i) => <button key={s} onClick={() => setStep(i)} className={`rounded-full px-3 py-2 text-xs font-bold ${i === step ? 'bg-wine-700 text-white' : i < step ? 'bg-wine-50 text-wine-700' : 'bg-slate-50 text-slate-500'}`}>{i + 1}. {s}</button>)}
      </div>

      <div className="mt-7 min-h-[430px]">
        {step === 0 && <StepCard title="House Type" note="Each type generates a different deterministic floor-plan layout.">
          <div className="grid gap-3">{HOUSE_TYPES.map(t => <button key={t} onClick={() => set('houseType', t)} className={`overflow-hidden rounded-2xl border text-left transition ${form.houseType === t ? 'border-wine-700 bg-wine-50' : 'border-line bg-white hover:border-wine-300'}`}>
            <div className="flex items-center gap-4 p-3"><img src={imageFor(t)} className="h-16 w-20 rounded-xl object-cover" /><div><div className="font-bold">{t}</div><div className="text-sm text-slate-500">{defaultsForHouseType(t).layout}</div></div></div>
          </button>)}</div>
        </StepCard>}

        {step === 1 && <StepCard title="Plot Size" note="Room area is validated against the floor-aware built-up area.">
          <Field label="Design Name" value={form.name} onChange={v => set('name', v)} />
          <Field label="Location" value={form.location || ''} onChange={v => set('location', v)} />
          <div className="grid grid-cols-2 gap-4"><Field label="Plot Width (ft)" type="number" value={form.plotWidth} onChange={v => set('plotWidth', Number(v))} /><Field label="Plot Depth (ft)" type="number" value={form.plotDepth} onChange={v => set('plotDepth', Number(v))} /></div>
          <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">Plot area: <b>{Number(form.plotWidth * form.plotDepth).toLocaleString()} sq ft</b></div>
        </StepCard>}

        {step === 2 && <StepCard title="Floors" note="Floors multiply the available built-up area and influence room placement.">
          <Field label="Floors" type="number" min="1" max={form.houseType === 'Apartment' ? '1' : '4'} value={form.floors} onChange={v => set('floors', form.houseType === 'Apartment' ? 1 : Number(v))} />
          <Select label="Roof Type" value={form.roofType} onChange={v => set('roofType', v)} options={['Flat modern', 'Pitched tile', 'Flat terrace', 'Shared slab', 'Flat + pergola', 'Custom']} />
          <Select label="Interior Theme" value={form.interiorTheme} onChange={v => set('interiorTheme', v)} options={['Luxury modern', 'Warm classic', 'Contemporary compact', 'Urban minimal', 'Modern townhouse', 'Scandinavian', 'Personalized']} />
        </StepCard>}

        {step === 3 && <StepCard title="Room Configuration" note="Rooms are arranged on a non-overlapping grid inspired by the uploaded floor-plan references.">
          <div className="grid grid-cols-2 gap-4"><Field label="Bedrooms" type="number" min="1" value={form.bedrooms} onChange={v => set('bedrooms', Number(v))} /><Field label="Bathrooms" type="number" min="1" value={form.bathrooms} onChange={v => set('bathrooms', Number(v))} /></div>
          <Check label="Home Office" checked={form.office} onChange={v => set('office', v)} />
          <Check label="Laundry" checked={form.laundry} onChange={v => set('laundry', v)} />
          <div className={`rounded-2xl p-4 text-sm ${validation.valid ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{validation.valid ? 'Validation passed' : 'Validation failed'} · Room area {validation.roomArea.toLocaleString()} sq ft / Built-up {validation.builtUpArea.toLocaleString()} sq ft</div>
        </StepCard>}

        {step === 4 && <StepCard title="Features" note="Features become structured inputs in design_config and floor_plan.">
          <div className="grid gap-3">{FEATURE_OPTIONS.map(f => <Check key={f} label={f} checked={form.features.includes(f)} onChange={checked => set('features', checked ? [...form.features, f] : form.features.filter(x => x !== f))} />)}</div>
          <div className="grid grid-cols-2 gap-4"><Field label="Rate / sq ft" type="number" value={form.baseRatePerSqFt} onChange={v => set('baseRatePerSqFt', Number(v))} /><Field label="Contingency %" type="number" value={form.contingencyPercent || 8} onChange={v => set('contingencyPercent', Number(v))} /></div>
        </StepCard>}

        {step === 5 && <StepCard title="Floor Plan Preview" note="The JSONB is generated automatically and saved silently.">
          <div className="grid grid-cols-2 gap-3 text-sm"><Metric label="House" value={form.houseType} /><Metric label="Floors" value={form.floors} /><Metric label="Rooms" value={config.rooms.length} /><Metric label="Estimate" value={`$${cost.total.toLocaleString()}`} /></div>
          <button disabled={!canContinue || saving} onClick={() => onSave(config)} className="btn-primary mt-6 w-full disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving...' : 'Save Design'}</button>
          {!canContinue && <p className="mt-3 text-sm text-red-700">Fix validation issues before saving.</p>}
        </StepCard>}
      </div>

      <div className="mt-7 flex justify-between gap-3"><button disabled={step === 0} onClick={() => setStep(s => Math.max(0, s - 1))} className="btn-secondary px-5 py-3 disabled:opacity-40">Back</button><button disabled={step === steps.length - 1} onClick={() => setStep(s => Math.min(steps.length - 1, s + 1))} className="btn-primary px-5 py-3 disabled:opacity-40">Continue</button></div>
    </aside>

    <section className="space-y-8">
      <div className="card overflow-hidden">
        <div className="border-b p-5">
          <h3 className="serif text-2xl font-bold">3D Source Preview</h3>
          <p className="text-sm text-slate-500">Uses the same generated design_config.</p>
        </div>
        <ThreeDViewer config={config} designId={designId} />
      </div>
      <div className="card overflow-hidden">
        <div className="border-b p-5">
          <h3 className="serif text-2xl font-bold">Floor Plan Preview</h3>
          <p className="text-sm text-slate-500">Room sizes, positions, doors, windows, staircase, and wall data.</p>
        </div>
        <FloorPlan config={config} />
      </div>
      <CostPanel cost={cost} />
    </section>
  </div>;
}

function StepCard({ title, note, children }) { return <div><h3 className="serif text-2xl font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-500">{note}</p><div className="mt-5 space-y-4">{children}</div></div>; }
function Field({ label, value, onChange, type = 'text', min, max }) { return <label><span className="label">{label}</span><input className="input py-3" min={min} max={max} type={type} value={value} onChange={e => onChange(e.target.value)} /></label>; }
function Select({ label, value, onChange, options }) { return <label><span className="label">{label}</span><select className="input py-3" value={value} onChange={e => onChange(e.target.value)}>{options.map(o => <option key={o} value={o}>{o}</option>)}</select></label>; }
function Check({ label, checked, onChange }) { return <label className="flex items-center justify-between rounded-2xl border border-line bg-white p-4 font-semibold"><span>{label}</span><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} className="h-5 w-5 accent-wine-700" /></label>; }
function Metric({ label, value }) { return <div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="font-bold text-slate-900">{value}</p></div>; }
function imageFor(type) { const map = { Villa: '/reference/villa.webp', Bungalow: '/reference/bungalow.webp', Duplex: '/reference/duplex.jpg', Apartment: '/reference/living-room.jpg', Townhouse: '/reference/kitchen.webp', 'Custom House': '/reference/floor-plan.jpg' }; return map[type] || '/reference/floor-plan.jpg'; }
