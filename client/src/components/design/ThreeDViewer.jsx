import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Html } from '@react-three/drei';
import { RotateCcw, Save } from 'lucide-react';
import { api } from '../../lib/api';

const FLOOR_HEIGHT = 11;
const WALL_HEIGHT = 9;
const WALL_THICKNESS = 0.35;
const SLAB = 0.28;

const themePalettes = {
  'Luxury modern': { wall: '#f4efe8', floor: '#d5c0a5', accent: '#6f1f1f', roof: '#2f3033', glass: '#a9c7df' },
  'Warm classic': { wall: '#f7ead7', floor: '#bf8f61', accent: '#7a3b1f', roof: '#7f3b2e', glass: '#b7d7e7' },
  'Contemporary compact': { wall: '#ede9e2', floor: '#caa57c', accent: '#404040', roof: '#343434', glass: '#9fc5d8' },
  'Urban minimal': { wall: '#f8f8f6', floor: '#d9d4c8', accent: '#111827', roof: '#4b5563', glass: '#b9d8e8' },
  'Modern townhouse': { wall: '#f4f1ec', floor: '#c7a77e', accent: '#3f3f46', roof: '#27272a', glass: '#a7cbe2' },
  Personalized: { wall: '#f6f0e8', floor: '#ceb18b', accent: '#6f1f1f', roof: '#47302a', glass: '#afd4e9' }
};

function normalizeDesign(config) {
  if (!config) return null;
  const plan = config.floorPlan || config.floor_plan || null;
  const rawRooms = plan?.rooms || config.rooms || [];
  if (!rawRooms.length) return null;
  const rooms = rawRooms.map((r, i) => ({
    id: r.id || `room-${i}`,
    name: r.name || r.type || `Room ${i + 1}`,
    type: r.type || 'room',
    floor: Number(r.floor || 1),
    x: Number(r.position?.x ?? r.x ?? 0),
    z: Number(r.position?.z ?? r.z ?? 0),
    width: Number(r.size?.width ?? r.width ?? 10),
    depth: Number(r.size?.depth ?? r.depth ?? 10),
    area: Number(r.size?.area ?? r.area ?? ((r.size?.width || r.width || 10) * (r.size?.depth || r.depth || 10))),
    color: r.color || '#eee'
  }));
  const plotWidth = Number(plan?.plot?.width || config.plotSize?.width || config.dimensions?.width || 60);
  const plotDepth = Number(plan?.plot?.depth || config.plotSize?.depth || config.dimensions?.depth || 70);
  const floors = Math.max(Number(config.floors || 1), ...rooms.map(r => r.floor));
  return {
    houseType: config.houseType || 'Custom House',
    roofType: config.roofType || 'Flat modern',
    interiorTheme: config.interiorTheme || 'Personalized',
    features: config.features || [],
    plotWidth,
    plotDepth,
    floors,
    rooms,
    doors: plan?.doors || [],
    windows: plan?.windows || [],
    walls: plan?.walls || [],
    staircasePosition: plan?.staircasePosition || null
  };
}

export default function ThreeDViewer({ config, designId }) {
  const design = useMemo(() => normalizeDesign(config), [config]);
  const [view, setView] = useState('exterior');
  const [selectedFloor, setSelectedFloor] = useState(1);
  const [resetKey, setResetKey] = useState(0);
  const [loadingPrefs, setLoadingPrefs] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!designId) return;
    let active = true;
    setLoadingPrefs(true);
    api(`/designs/${designId}/3d-config`).then(d => {
      if (!active || !d.config?.view_config) return;
      if (d.config.view_config.view) setView(d.config.view_config.view);
      if (d.config.view_config.selectedFloor) setSelectedFloor(d.config.view_config.selectedFloor);
    }).catch(() => {}).finally(() => active && setLoadingPrefs(false));
    return () => { active = false; };
  }, [designId]);

  useEffect(() => { if (design) setSelectedFloor(f => Math.min(Math.max(1, f), design.floors)); }, [design]);

  async function save3DConfig() {
    if (!designId) return setMessage('Save the design first, then 3D view preferences can be saved.');
    setSavingPrefs(true);
    setMessage('');
    try {
      await api(`/designs/${designId}/3d-config`, { method: 'PUT', body: JSON.stringify({ view_config: { view, selectedFloor } }) });
      setMessage('3D view preference saved.');
    } catch (e) {
      setMessage(e.message || 'Unable to save 3D preference.');
    } finally {
      setSavingPrefs(false);
    }
  }

  if (!design) {
    return <div className="flex h-[560px] items-center justify-center bg-gradient-to-br from-slate-50 to-wine-50 p-8 text-center">
      <div className="max-w-md rounded-3xl bg-white p-8 shadow-soft">
        <h3 className="serif text-2xl font-bold">3D preview unavailable</h3>
        <p className="mt-3 text-slate-600">Create or load a saved design with floor-plan data to generate the procedural 3D home.</p>
      </div>
    </div>;
  }

  const viewButtons = [
    ['exterior', 'Exterior View'], ['interior', 'Interior View'], ['top', 'Top Floor Plan View'], ['walkthrough', 'Walkthrough View']
  ];

  return <div className="relative h-[560px] overflow-hidden bg-gradient-to-br from-slate-100 to-wine-50">
    <div className="absolute left-4 right-4 top-4 z-10 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2 rounded-2xl bg-white/90 p-2 shadow-soft backdrop-blur">
        {viewButtons.map(([id, label]) => <button key={id} onClick={() => setView(id)} className={`rounded-full px-4 py-2 text-xs font-bold transition ${view === id ? 'bg-wine-700 text-white' : 'bg-slate-50 text-slate-700 hover:bg-wine-50'}`}>{label}</button>)}
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-white/90 p-2 shadow-soft backdrop-blur">
        {design.floors > 1 && <select value={selectedFloor} onChange={e => setSelectedFloor(Number(e.target.value))} className="rounded-full border border-line bg-white px-3 py-2 text-xs font-bold outline-none">
          {Array.from({ length: design.floors }, (_, i) => i + 1).map(f => <option key={f} value={f}>Floor {f}</option>)}
        </select>}
        <button onClick={() => setResetKey(k => k + 1)} className="rounded-full bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-wine-50"><RotateCcw size={15} className="inline" /> Reset</button>
        <button onClick={save3DConfig} disabled={savingPrefs} className="rounded-full bg-wine-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><Save size={15} className="inline" /> {savingPrefs ? 'Saving' : 'Save View'}</button>
      </div>
    </div>

    {(loadingPrefs || message) && <div className="absolute bottom-4 left-4 z-10 rounded-2xl bg-white/90 px-4 py-3 text-sm text-slate-700 shadow-soft backdrop-blur">{loadingPrefs ? 'Loading 3D preferences...' : message}</div>}

    <Canvas shadows dpr={[1, 1.75]}>
      <PerspectiveCamera makeDefault fov={45} />
      <SceneCameraController design={design} view={view} selectedFloor={selectedFloor} resetKey={resetKey} />
      <color attach="background" args={['#f8f6f2']} />
      <fog attach="fog" args={['#f8f6f2', 120, 260]} />
      <ambientLight intensity={0.62} />
      <directionalLight castShadow position={[45, 70, 35]} intensity={1.35} shadow-mapSize={[2048, 2048]} />
      <pointLight position={[-35, 25, -20]} intensity={0.35} color="#fff3df" />
      <ProceduralHome design={design} view={view} selectedFloor={selectedFloor} />
      <OrbitControls makeDefault enableZoom enablePan enableRotate maxPolarAngle={view === 'top' ? 0.02 : Math.PI / 2.05} minDistance={8} maxDistance={240} />
      <Html position={[-design.plotWidth / 2, 1, -design.plotDepth / 2]} className="pointer-events-none"><span className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-slate-700 shadow">{design.houseType} · {design.floors} floor{design.floors > 1 ? 's' : ''}</span></Html>
    </Canvas>
  </div>;
}

function SceneCameraController({ design, view, selectedFloor, resetKey }) {
  const { camera, controls } = useThree();
  const target = useMemo(() => new THREE.Vector3(0, (selectedFloor - 1) * FLOOR_HEIGHT + 2, 0), [selectedFloor]);

  useEffect(() => {
    const maxDim = Math.max(design.plotWidth, design.plotDepth);
    let pos;
    let look = target.clone();
    if (view === 'exterior') pos = new THREE.Vector3(maxDim * 0.82, design.floors * FLOOR_HEIGHT + 22, maxDim * 0.95);
    if (view === 'interior') { pos = new THREE.Vector3(0, (selectedFloor - 1) * FLOOR_HEIGHT + 5.2, design.plotDepth * 0.28); look = new THREE.Vector3(0, (selectedFloor - 1) * FLOOR_HEIGHT + 4.2, 0); }
    if (view === 'top') { pos = new THREE.Vector3(0, design.floors * FLOOR_HEIGHT + maxDim * 1.05, 0.01); look = new THREE.Vector3(0, 0, 0); }
    if (view === 'walkthrough') { pos = new THREE.Vector3(-design.plotWidth * 0.18, (selectedFloor - 1) * FLOOR_HEIGHT + 4.1, design.plotDepth * 0.42); look = new THREE.Vector3(0, (selectedFloor - 1) * FLOOR_HEIGHT + 3.8, 0); }
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    if (controls) { controls.target.copy(look); controls.update(); }
  }, [camera, controls, design, view, selectedFloor, resetKey, target]);
  return null;
}

function ProceduralHome({ design, view, selectedFloor }) {
  const palette = themePalettes[design.interiorTheme] || themePalettes.Personalized;
  const visibleRooms = view === 'interior' || view === 'top' || view === 'walkthrough'
    ? design.rooms.filter(r => r.floor === selectedFloor)
    : design.rooms;
  const showFullExterior = view === 'exterior';

  return <group>
    <Ground design={design} />
    <GardenAndSite design={design} palette={palette} />
    {Array.from({ length: design.floors }, (_, i) => <FloorPlate key={`plate-${i}`} design={design} floor={i + 1} palette={palette} visible={showFullExterior || selectedFloor === i + 1} />)}
    {visibleRooms.map(room => <RoomShell key={room.id} room={room} design={design} palette={palette} mode={view} />)}
    {visibleRooms.map(room => <RoomFurniture key={`furn-${room.id}`} room={room} palette={palette} mode={view} />)}
    <Roof design={design} palette={palette} />
    <FeatureGeometry design={design} palette={palette} selectedFloor={selectedFloor} view={view} />
  </group>;
}

function Ground({ design }) {
  return <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.08, 0]}>
    <planeGeometry args={[design.plotWidth + 36, design.plotDepth + 36]} />
    <meshStandardMaterial color="#e9e0d2" roughness={0.9} />
  </mesh>;
}

function FloorPlate({ design, floor, palette, visible }) {
  if (!visible) return null;
  const y = (floor - 1) * FLOOR_HEIGHT;
  return <mesh receiveShadow position={[0, y - SLAB / 2, 0]}>
    <boxGeometry args={[design.plotWidth * 0.86, SLAB, design.plotDepth * 0.82]} />
    <meshStandardMaterial color={palette.floor} roughness={0.75} />
  </mesh>;
}

function RoomShell({ room, palette, mode }) {
  const yBase = (room.floor - 1) * FLOOR_HEIGHT;
  const wallHeight = mode === 'top' ? 2.2 : mode === 'interior' || mode === 'walkthrough' ? 4.1 : WALL_HEIGHT;
  const wallY = yBase + wallHeight / 2;
  const wallMat = mode === 'exterior' ? palette.wall : '#fff9f0';
  const opacity = mode === 'interior' || mode === 'walkthrough' ? 0.82 : 1;

  return <group position={[room.x, 0, room.z]}>
    <mesh castShadow receiveShadow position={[0, yBase + 0.03, 0]}>
      <boxGeometry args={[room.width, 0.12, room.depth]} />
      <meshStandardMaterial color={room.color || palette.floor} roughness={0.8} />
    </mesh>
    <Wall pos={[0, wallY, -room.depth / 2]} size={[room.width, wallHeight, WALL_THICKNESS]} color={wallMat} opacity={opacity} />
    <Wall pos={[0, wallY, room.depth / 2]} size={[room.width, wallHeight, WALL_THICKNESS]} color={wallMat} opacity={opacity} />
    <Wall pos={[-room.width / 2, wallY, 0]} size={[WALL_THICKNESS, wallHeight, room.depth]} color={wallMat} opacity={opacity} />
    <Wall pos={[room.width / 2, wallY, 0]} size={[WALL_THICKNESS, wallHeight, room.depth]} color={wallMat} opacity={opacity} />
    <Door room={room} palette={palette} yBase={yBase} />
    <Windows room={room} palette={palette} yBase={yBase} />
  </group>;
}

function Wall({ pos, size, color, opacity }) {
  return <mesh castShadow receiveShadow position={pos}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} roughness={0.78} />
  </mesh>;
}

function Door({ room, palette, yBase }) {
  return <mesh position={[0, yBase + 3.1, room.depth / 2 + 0.19]} castShadow>
    <boxGeometry args={[3.2, 6.2, 0.18]} />
    <meshStandardMaterial color={room.type === 'garage' ? '#666' : palette.accent} roughness={0.7} />
  </mesh>;
}

function Windows({ room, palette, yBase }) {
  const count = room.type === 'bathroom' ? 1 : Math.max(1, Math.floor(room.width / 16));
  return <group>
    {Array.from({ length: count }, (_, i) => {
      const x = -room.width / 2 + ((i + 1) * room.width) / (count + 1);
      return <mesh key={i} position={[x, yBase + 5.4, -room.depth / 2 - 0.2]}>
        <boxGeometry args={[4.8, 3.1, 0.16]} />
        <meshPhysicalMaterial color={palette.glass} transparent opacity={0.58} roughness={0.1} metalness={0.05} transmission={0.2} />
      </mesh>;
    })}
  </group>;
}

function RoomFurniture({ room, palette }) {
  const y = (room.floor - 1) * FLOOR_HEIGHT + 0.35;
  if (room.type === 'bedroom') return <Bedroom room={room} y={y} palette={palette} />;
  if (room.type === 'living') return <Living room={room} y={y} palette={palette} />;
  if (room.type === 'kitchen') return <Kitchen room={room} y={y} palette={palette} />;
  if (room.type === 'bathroom') return <Bathroom room={room} y={y} palette={palette} />;
  if (room.type === 'dining') return <Dining room={room} y={y} palette={palette} />;
  if (room.type === 'staircase') return <Staircase room={room} y={y} palette={palette} />;
  if (room.type === 'garage') return <Car room={room} y={y} />;
  return null;
}

function Bedroom({ room, y, palette }) {
  return <group position={[room.x, y, room.z]}>
    <Box pos={[0, 0.45, 0]} size={[Math.min(room.width * 0.58, 10), 0.9, Math.min(room.depth * 0.5, 12)]} color="#d9dce2" />
    <Box pos={[0, 1.05, -Math.min(room.depth * 0.18, 3)]} size={[Math.min(room.width * 0.52, 9), 0.35, 2.1]} color="#f6f7fb" />
    <Box pos={[0, 1.0, Math.min(room.depth * 0.26, 4.8)]} size={[Math.min(room.width * 0.6, 10.5), 2.0, 0.4]} color={palette.accent} />
    <Box pos={[-room.width * 0.34, 0.7, 0]} size={[1.6, 1.4, 1.6]} color="#f7f4ef" />
    <Box pos={[room.width * 0.34, 0.7, 0]} size={[1.6, 1.4, 1.6]} color="#f7f4ef" />
  </group>;
}

function Living({ room, y, palette }) {
  return <group position={[room.x, y, room.z]}>
    <Box pos={[-room.width * 0.18, 0.6, 0]} size={[Math.min(room.width * 0.45, 12), 1.2, 3]} color="#f1eee8" />
    <Box pos={[-room.width * 0.18, 1.35, 1.15]} size={[Math.min(room.width * 0.45, 12), 1.3, 0.7]} color="#e7e1d8" />
    <Box pos={[room.width * 0.18, 0.35, 0]} size={[Math.min(room.width * 0.24, 6), 0.7, Math.min(room.depth * 0.22, 5)]} color="#b98b63" />
    <Box pos={[0, 2.2, -room.depth * 0.38]} size={[Math.min(room.width * 0.35, 10), 2.9, 0.25]} color="#111827" />
    <Box pos={[0, 1.1, -room.depth * 0.42]} size={[Math.min(room.width * 0.42, 12), 0.45, 1.2]} color={palette.accent} />
  </group>;
}

function Kitchen({ room, y, palette }) {
  return <group position={[room.x, y, room.z]}>
    <Box pos={[-room.width * 0.32, 1.1, -room.depth * 0.35]} size={[2.1, 2.2, room.depth * 0.55]} color="#f8f8f6" />
    <Box pos={[0, 1.1, -room.depth * 0.42]} size={[room.width * 0.72, 2.2, 2.0]} color="#f8f8f6" />
    <Box pos={[0, 2.35, -room.depth * 0.42]} size={[room.width * 0.72, 0.25, 2.1]} color="#f4f1ea" />
    <Box pos={[0, 1.15, room.depth * 0.05]} size={[Math.min(room.width * 0.54, 13), 2.3, 3.2]} color="#c99966" />
    <Box pos={[room.width * 0.34, 2.6, -room.depth * 0.35]} size={[2.6, 5.2, 2.4]} color="#cfd4da" />
    <Pendant x={-2} y={4.9} z={room.depth * 0.05} /><Pendant x={2} y={4.9} z={room.depth * 0.05} />
  </group>;
}

function Dining({ room, y }) {
  const chairs = [];
  [-1, 1].forEach(side => Array.from({ length: 3 }, (_, i) => chairs.push(<Box key={`${side}-${i}`} pos={[-3 + i * 3, 0.75, side * 3]} size={[1.3, 1.5, 1.3]} color="#eee9df" />)));
  return <group position={[room.x, y, room.z]}>
    <Box pos={[0, 1, 0]} size={[Math.min(room.width * 0.45, 8), 0.65, Math.min(room.depth * 0.28, 5)]} color="#b98b63" />
    {chairs}
  </group>;
}

function Bathroom({ room, y }) {
  return <group position={[room.x, y, room.z]}>
    <Box pos={[-room.width * 0.2, 0.55, 0]} size={[Math.min(room.width * 0.45, 5), 1.1, Math.min(room.depth * 0.36, 4)]} color="#f7fbff" />
    <Box pos={[room.width * 0.25, 1.0, -room.depth * 0.25]} size={[2.0, 2.0, 1.3]} color="#ffffff" />
    <mesh position={[room.width * 0.25, 0.8, room.depth * 0.22]}><cylinderGeometry args={[0.75, 0.75, 1.2, 24]} /><meshStandardMaterial color="#f7fbff" /></mesh>
  </group>;
}

function Staircase({ room, y, palette }) {
  const steps = 9;
  return <group position={[room.x - room.width * 0.3, y, room.z - room.depth * 0.25]}>
    {Array.from({ length: steps }, (_, i) => <Box key={i} pos={[i * 0.85, i * 0.28, i * 0.45]} size={[0.9, 0.28, 2.2]} color={palette.accent} />)}
  </group>;
}

function Car({ room, y }) {
  const wheels = [];
  [-1, 1].forEach(x => [-1, 1].forEach(z => wheels.push(<mesh key={`${x}-${z}`} position={[x * 4, 0.35, z * 2.5]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.7, 0.7, 0.45, 24]} /><meshStandardMaterial color="#111827" /></mesh>)));
  return <group position={[room.x, y, room.z]}>
    <Box pos={[0, 0.8, 0]} size={[Math.min(room.width * 0.65, 13), 1.6, Math.min(room.depth * 0.45, 7)]} color="#d7dce3" />
    <Box pos={[0, 1.9, -0.2]} size={[Math.min(room.width * 0.38, 7), 1.4, Math.min(room.depth * 0.28, 4)]} color="#9db2ce" />
    {wheels}
  </group>;
}

function Pendant({ x, y, z }) {
  return <group position={[x, y, z]}><mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.04, 0.04, 1.5, 8]} /><meshStandardMaterial color="#111827" /></mesh><mesh><coneGeometry args={[0.75, 0.9, 32]} /><meshStandardMaterial color="#1f2937" /></mesh><pointLight position={[0, -0.25, 0]} intensity={0.25} color="#fff2d8" /></group>;
}

function Box({ pos, size, color }) {
  return <mesh castShadow receiveShadow position={pos}><boxGeometry args={size} /><meshStandardMaterial color={color} roughness={0.72} /></mesh>;
}

function Roof({ design, palette }) {
  const y = design.floors * FLOOR_HEIGHT + 0.35;
  const w = design.plotWidth * 0.88;
  const d = design.plotDepth * 0.84;
  const pitched = /pitched|tile/i.test(design.roofType) || design.houseType === 'Bungalow';
  if (pitched) return <mesh castShadow position={[0, y + 2.4, 0]} geometry={pitchedRoofGeometry(w, d, 4.8)}><meshStandardMaterial color={palette.roof} roughness={0.82} /></mesh>;
  return <group>
    <mesh castShadow receiveShadow position={[0, y, 0]}><boxGeometry args={[w, 0.65, d]} /><meshStandardMaterial color={palette.roof} roughness={0.85} /></mesh>
    {/terrace|pergola/i.test(design.roofType) && <Pergola width={Math.min(18, w * 0.35)} depth={Math.min(14, d * 0.25)} y={y + 1.2} palette={palette} />}
  </group>;
}

function pitchedRoofGeometry(width, depth, height) {
  const hw = width / 2, hd = depth / 2;
  const vertices = new Float32Array([
    -hw, 0, -hd, hw, 0, -hd, 0, height, -hd,
    -hw, 0, hd, 0, height, hd, hw, 0, hd,
    -hw, 0, -hd, -hw, 0, hd, 0, height, hd, 0, height, -hd,
    hw, 0, -hd, 0, height, -hd, 0, height, hd, hw, 0, hd,
    -hw, 0, -hd, hw, 0, -hd, hw, 0, hd, -hw, 0, hd
  ]);
  const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 6, 8, 9, 10, 11, 12, 10, 12, 13, 14, 15, 16, 14, 16, 17];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function Pergola({ width, depth, y, palette }) {
  return <group position={[0, y, 0]}>
    {[-1, 1].map(x => [-1, 1].map(z => <Box key={`${x}-${z}`} pos={[x * width / 2, 1.3, z * depth / 2]} size={[0.45, 2.6, 0.45]} color={palette.accent} />))}
    {Array.from({ length: 5 }, (_, i) => <Box key={i} pos={[-width / 2 + i * width / 4, 2.7, 0]} size={[0.28, 0.28, depth + 1.2]} color={palette.accent} />)}
  </group>;
}

function FeatureGeometry({ design, palette, selectedFloor, view }) {
  const y = (selectedFloor - 1) * FLOOR_HEIGHT + 0.4;
  return <group>
    {design.features.includes('Balcony') && <Balconies rooms={design.rooms.filter(r => r.floor === Math.min(2, design.floors) && ['bedroom', 'living'].includes(r.type)).slice(0, 2)} palette={palette} />}
    {design.features.includes('Terrace') && <Terrace design={design} palette={palette} />}
    {design.features.includes('Swimming Pool') && <Pool design={design} />}
    {design.features.includes('Parking') && <Parking design={design} />}
    {design.features.includes('Staircase') && !design.rooms.some(r => r.type === 'staircase' && r.floor === selectedFloor) && view !== 'exterior' && <Staircase room={{ x: design.plotWidth * 0.28, z: 0, width: 8, depth: 12 }} y={y} palette={palette} />}
  </group>;
}

function Balconies({ rooms, palette }) {
  return <group>{rooms.map(r => { const y = (r.floor - 1) * FLOOR_HEIGHT + 0.35; return <group key={r.id} position={[r.x, y, r.z + r.depth / 2 + 3]}><Box pos={[0, 0, 0]} size={[Math.min(r.width * 0.78, 14), 0.3, 5.2]} color="#ded6ca" /><Railing width={Math.min(r.width * 0.78, 14)} depth={5.2} y={1.3} color={palette.accent} /></group>; })}</group>;
}

function Terrace({ design, palette }) {
  const y = design.floors * FLOOR_HEIGHT + 0.9;
  return <group position={[design.plotWidth * 0.18, y, -design.plotDepth * 0.18]}><Box pos={[0, 0, 0]} size={[design.plotWidth * 0.34, 0.35, design.plotDepth * 0.22]} color="#e6ded2" /><Railing width={design.plotWidth * 0.34} depth={design.plotDepth * 0.22} y={1.25} color={palette.accent} /></group>;
}

function Railing({ width, depth, y, color }) {
  return <group>
    <Box pos={[0, y, depth / 2]} size={[width, 0.18, 0.18]} color={color} />
    <Box pos={[-width / 2, y, 0]} size={[0.18, 0.18, depth]} color={color} />
    <Box pos={[width / 2, y, 0]} size={[0.18, 0.18, depth]} color={color} />
    {Array.from({ length: 7 }, (_, i) => <Box key={i} pos={[-width / 2 + i * width / 6, y / 2, depth / 2]} size={[0.15, y, 0.15]} color={color} />)}
  </group>;
}

function Pool({ design }) {
  return <mesh position={[design.plotWidth * 0.32, 0.08, -design.plotDepth * 0.32]} receiveShadow>
    <boxGeometry args={[Math.min(22, design.plotWidth * 0.24), 0.22, Math.min(13, design.plotDepth * 0.16)]} />
    <meshPhysicalMaterial color="#60c8ef" transparent opacity={0.78} roughness={0.05} transmission={0.25} />
  </mesh>;
}

function Parking({ design }) {
  return <group position={[-design.plotWidth * 0.32, 0.02, design.plotDepth * 0.36]}><Box pos={[0, 0, 0]} size={[Math.min(20, design.plotWidth * 0.26), 0.08, Math.min(14, design.plotDepth * 0.18)]} color="#b9b3a8" /><Car room={{ x: 0, z: 0, width: 18, depth: 12 }} y={0.25} /></group>;
}

function GardenAndSite({ design }) {
  const shrubs = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    const edge = i % 4;
    const t = (i + 1) / (Math.ceil(count / 4) + 1);
    const x = edge < 2 ? -design.plotWidth / 2 + t * design.plotWidth : (edge === 2 ? -design.plotWidth / 2 - 4 : design.plotWidth / 2 + 4);
    const z = edge < 2 ? (edge === 0 ? -design.plotDepth / 2 - 4 : design.plotDepth / 2 + 4) : -design.plotDepth / 2 + t * design.plotDepth;
    shrubs.push([x, z]);
  }
  return <group>
    <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[design.plotWidth, design.plotDepth]} /><meshStandardMaterial color="#d8dfca" roughness={0.95} /></mesh>
    {design.features.includes('Garden') && shrubs.map(([x, z], i) => <Shrub key={i} x={x} z={z} scale={0.8 + (i % 3) * 0.18} />)}
  </group>;
}

function Shrub({ x, z, scale }) {
  return <group position={[x, 0.5 * scale, z]} scale={scale}>
    <mesh castShadow><sphereGeometry args={[1.1, 16, 12]} /><meshStandardMaterial color="#4f8b3a" roughness={0.9} /></mesh>
    <mesh position={[0.8, -0.05, 0.3]} castShadow><sphereGeometry args={[0.75, 14, 10]} /><meshStandardMaterial color="#5f9f45" roughness={0.9} /></mesh>
  </group>;
}

function AnimatedWalkHint({ enabled }) {
  const ref = useRef();
  useFrame(({ clock }) => { if (enabled && ref.current) ref.current.position.y = 0.2 + Math.sin(clock.elapsedTime * 2) * 0.06; });
  return null;
}
