export const HOUSE_TYPES = ['Villa', 'Bungalow', 'Duplex', 'Apartment', 'Townhouse', 'Custom House'];
export const FEATURE_OPTIONS = ['Balcony', 'Garden', 'Parking', 'Terrace', 'Staircase', 'Swimming Pool'];
export const ROOM_COLORS = {
  living: '#efe7dd', kitchen: '#dfeee8', dining: '#f8ecd5', bedroom: '#e8e6f7', bathroom: '#ddeafa', office: '#e5edf3', foyer: '#ead7c6', laundry: '#f3dfd4', garage: '#e7e2dc', balcony: '#def2e8', terrace: '#e9eef6', staircase: '#ddd6cf', pool: '#cdeffd'
};

const typeDefaults = {
  Villa: { width: 70, depth: 90, floors: 2, coverage: 0.48, roofType: 'Flat + pergola', interiorTheme: 'Luxury modern', bedrooms: 4, bathrooms: 4, layout: 'courtyard' },
  Bungalow: { width: 55, depth: 70, floors: 1, coverage: 0.55, roofType: 'Pitched tile', interiorTheme: 'Warm classic', bedrooms: 3, bathrooms: 2, layout: 'single-wing' },
  Duplex: { width: 30, depth: 60, floors: 2, coverage: 0.68, roofType: 'Flat modern', interiorTheme: 'Contemporary compact', bedrooms: 3, bathrooms: 3, layout: 'vertical-split' },
  Apartment: { width: 38, depth: 48, floors: 1, coverage: 0.82, roofType: 'Shared slab', interiorTheme: 'Urban minimal', bedrooms: 2, bathrooms: 2, layout: 'corridor' },
  Townhouse: { width: 24, depth: 75, floors: 3, coverage: 0.72, roofType: 'Flat terrace', interiorTheme: 'Modern townhouse', bedrooms: 3, bathrooms: 3, layout: 'narrow-stack' },
  'Custom House': { width: 50, depth: 60, floors: 1, coverage: 0.62, roofType: 'Custom', interiorTheme: 'Personalized', bedrooms: 3, bathrooms: 2, layout: 'balanced' }
};

export function defaultsForHouseType(houseType = 'Villa') {
  return typeDefaults[houseType] || typeDefaults['Custom House'];
}

function id(prefix, floor, index) { return `${prefix}-${floor}-${index}`; }
function clamp(n, min, max) { return Math.max(min, Math.min(max, Number(n) || min)); }

function roomProgram(form) {
  const bedrooms = clamp(form.bedrooms, 1, 8);
  const bathrooms = clamp(form.bathrooms, 1, 8);
  const rooms = [
    { type: 'foyer', name: 'Foyer', weight: 0.55 },
    { type: 'living', name: 'Living Room', weight: 1.7 },
    { type: 'kitchen', name: 'Kitchen', weight: 1.1 },
    { type: 'dining', name: 'Dining', weight: 0.95 },
    ...Array.from({ length: bedrooms }, (_, i) => ({ type: 'bedroom', name: `Bedroom ${i + 1}`, weight: i === 0 ? 1.35 : 1.05 })),
    ...Array.from({ length: bathrooms }, (_, i) => ({ type: 'bathroom', name: `Bath ${i + 1}`, weight: 0.45 }))
  ];
  if (form.office) rooms.push({ type: 'office', name: 'Home Office', weight: 0.75 });
  if (form.laundry) rooms.push({ type: 'laundry', name: 'Laundry', weight: 0.42 });
  if (form.features?.includes('Parking')) rooms.push({ type: 'garage', name: 'Parking / Garage', weight: 1.15 });
  if (form.features?.includes('Balcony')) rooms.push({ type: 'balcony', name: 'Balcony', weight: 0.42, outdoor: true });
  if (form.features?.includes('Terrace')) rooms.push({ type: 'terrace', name: 'Terrace', weight: 0.65, outdoor: true });
  if (form.features?.includes('Staircase') || Number(form.floors) > 1) rooms.push({ type: 'staircase', name: 'Staircase', weight: 0.36 });
  if (form.features?.includes('Swimming Pool')) rooms.push({ type: 'pool', name: 'Swimming Pool', weight: 0.9, outdoor: true });
  return rooms;
}

function floorForRoom(room, index, floors, houseType) {
  if (floors <= 1) return 1;
  if (houseType === 'Townhouse') {
    if (['garage', 'foyer', 'kitchen', 'dining', 'living', 'staircase'].includes(room.type)) return 1;
    if (room.type === 'terrace') return floors;
    return Math.min(floors, 2 + (index % Math.max(1, floors - 1)));
  }
  if (houseType === 'Duplex') {
    if (['foyer', 'living', 'kitchen', 'dining', 'garage', 'staircase', 'pool'].includes(room.type)) return 1;
    return 2;
  }
  if (houseType === 'Villa') {
    if (['foyer', 'living', 'kitchen', 'dining', 'garage', 'pool', 'staircase'].includes(room.type)) return 1;
    if (room.name === 'Bedroom 1') return 1;
    return Math.min(floors, 2);
  }
  return index % floors + 1;
}

function layoutGrid(houseType, floor, roomsOnFloor, width, depth) {
  if (houseType === 'Apartment') return { cols: 3, rows: Math.max(2, Math.ceil(roomsOnFloor / 3)), xBias: 0, zBias: 0 };
  if (houseType === 'Duplex') return { cols: 2, rows: Math.max(3, Math.ceil(roomsOnFloor / 2)), xBias: floor === 1 ? -width * 0.02 : width * 0.02, zBias: 0 };
  if (houseType === 'Townhouse') return { cols: 2, rows: Math.max(4, Math.ceil(roomsOnFloor / 2)), xBias: 0, zBias: 0 };
  if (houseType === 'Bungalow') return { cols: 3, rows: Math.max(2, Math.ceil(roomsOnFloor / 3)), xBias: 0, zBias: depth * 0.02 };
  if (houseType === 'Villa') return { cols: 4, rows: Math.max(2, Math.ceil(roomsOnFloor / 4)), xBias: 0, zBias: 0 };
  return { cols: Math.ceil(Math.sqrt(roomsOnFloor)), rows: Math.ceil(roomsOnFloor / Math.ceil(Math.sqrt(roomsOnFloor))), xBias: 0, zBias: 0 };
}

function generateFloorPlan(form, designIdSeed) {
  const houseType = form.houseType || 'Villa';
  const def = defaultsForHouseType(houseType);
  const width = clamp(form.plotWidth || form.width, 18, 200);
  const depth = clamp(form.plotDepth || form.depth, 24, 240);
  const floors = clamp(form.floors, 1, houseType === 'Apartment' ? 1 : 4);
  const plotArea = width * depth;
  const coverageRatio = Number(form.coverageRatio || def.coverage);
  const maxFootprint = plotArea * coverageRatio;
  const builtUpArea = maxFootprint * floors;
  const requestedRooms = roomProgram(form);
  const totalWeight = requestedRooms.reduce((s, r) => s + r.weight, 0);

  const floor_plan = {
    version: 1,
    generatedAt: new Date().toISOString(),
    plot: { width, depth, plotArea, coverageRatio, maxFootprint, builtUpArea },
    rooms: [], doors: [], windows: [], staircasePosition: null, walls: []
  };

  const grouped = new Map();
  requestedRooms.forEach((room, i) => {
    const floor = floorForRoom(room, i, floors, houseType);
    grouped.set(floor, [...(grouped.get(floor) || []), { ...room, originalIndex: i }]);
  });

  for (let floor = 1; floor <= floors; floor++) {
    const list = grouped.get(floor) || [];
    const { cols, rows, xBias, zBias } = layoutGrid(houseType, floor, Math.max(1, list.length), width, depth);
    const cellW = width / cols;
    const cellD = depth / rows;

    const occupied = new Set();
    list.forEach((room, i) => {
      let col = i % cols;
      let row = Math.floor(i / cols);

      // Layout-specific deterministic positioning. No random placement means no random overlaps.
      if (houseType === 'Villa' && room.type === 'living') { col = 0; row = 0; }
      if (houseType === 'Villa' && room.type === 'pool') { col = cols - 1; row = rows - 1; }
      if (houseType === 'Bungalow' && room.type === 'foyer') { col = 1; row = rows - 1; }
      if (houseType === 'Apartment' && room.type === 'kitchen') { col = 1; row = 0; }
      if (houseType === 'Duplex' && room.type === 'staircase') { col = cols - 1; row = Math.min(1, rows - 1); }
      if (houseType === 'Townhouse' && room.type === 'staircase') { col = 1; row = Math.min(1, rows - 1); }

      // Resolve any deterministic template collision by walking to the next free grid cell.
      let guard = 0;
      while (occupied.has(`${col}-${row}`) && guard < cols * rows) {
        const n = (row * cols + col + 1) % (cols * rows);
        col = n % cols;
        row = Math.floor(n / cols);
        guard++;
      }
      occupied.add(`${col}-${row}`);

      const areaShare = (room.weight / totalWeight) * builtUpArea;
      const targetArea = Math.min(areaShare, cellW * cellD * 0.82);
      const aspect = ['living', 'garage', 'pool'].includes(room.type) ? 1.35 : ['bathroom', 'staircase', 'balcony'].includes(room.type) ? 0.75 : 1.05;
      let roomW = Math.min(cellW * 0.9, Math.sqrt(targetArea * aspect));
      let roomD = Math.min(cellD * 0.88, targetArea / Math.max(roomW, 1));
      roomW = Math.max(room.type === 'bathroom' ? 6 : 8, roomW);
      roomD = Math.max(room.type === 'bathroom' ? 6 : 8, roomD);
      roomW = Math.min(roomW, cellW * 0.9);
      roomD = Math.min(roomD, cellD * 0.88);

      const x = -width / 2 + col * cellW + cellW / 2 + xBias;
      const z = -depth / 2 + row * cellD + cellD / 2 + zBias;
      const planRoom = {
        id: id(room.type, floor, i), name: room.name, type: room.type, floor,
        size: { width: +roomW.toFixed(2), depth: +roomD.toFixed(2), area: +(roomW * roomD).toFixed(2), unit: 'ft' },
        position: { x: +x.toFixed(2), y: 0, z: +z.toFixed(2) },
        color: ROOM_COLORS[room.type] || '#eee', material: form.interiorTheme || def.interiorTheme
      };
      floor_plan.rooms.push(planRoom);

      floor_plan.doors.push({ id: `door-${planRoom.id}`, roomId: planRoom.id, floor, wall: row === rows - 1 ? 'south' : 'interior', width: 3 });
      floor_plan.windows.push({ id: `window-${planRoom.id}`, roomId: planRoom.id, floor, wall: col === 0 ? 'west' : col === cols - 1 ? 'east' : 'north', width: room.type === 'bathroom' ? 2 : 5 });
      floor_plan.walls.push({ id: `wall-${planRoom.id}`, roomId: planRoom.id, floor, thickness: 0.5, x, z, width: roomW, depth: roomD });
      if (room.type === 'staircase') floor_plan.staircasePosition = { floor, x: +x.toFixed(2), z: +z.toFixed(2), width: +roomW.toFixed(2), depth: +roomD.toFixed(2) };
    });
  }

  return floor_plan;
}

export function createDesignConfig(form = {}) {
  const houseType = form.houseType || 'Villa';
  const def = defaultsForHouseType(houseType);
  const features = Array.isArray(form.features) ? form.features : [];
  const floor_plan = generateFloorPlan({ ...def, ...form, features }, form.id);
  const rooms = floor_plan.rooms.map(r => ({
    id: r.id, name: r.name, type: r.type, floor: r.floor,
    x: r.position.x, z: r.position.z, width: r.size.width, depth: r.size.depth,
    height: r.type === 'living' ? 12 : r.type === 'garage' ? 11 : 10,
    area: r.size.area, color: r.color, material: r.material
  }));
  const defaultRate = Number(form.costPerSqft || form.baseRatePerSqFt || (houseType === 'Villa' ? 230 : houseType === 'Apartment' ? 165 : houseType === 'Duplex' ? 185 : 175));
  const costInputs = {
    currency: form.currency || 'USD',
    costPerSqft: defaultRate,
    baseRatePerSqFt: defaultRate,
    featureCosts: { ...DEFAULT_FEATURE_COSTS, ...(form.featureCosts || {}) },
    contingencyPercent: Number(form.contingencyPercent || 0)
  };
  const actualFloors = Math.max(1, ...floor_plan.rooms.map(r => r.floor || 1));
  return {
    version: 2,
    generatedAt: new Date().toISOString(),
    project: { name: form.name || `${houseType} Design`, location: form.location || '' },
    houseType,
    plotSize: { width: floor_plan.plot.width, depth: floor_plan.plot.depth, area: floor_plan.plot.plotArea, unit: 'ft' },
    floors: actualFloors,
    rooms,
    features,
    roofType: form.roofType || def.roofType,
    interiorTheme: form.interiorTheme || def.interiorTheme,
    costInputs,
    floorPlan: floor_plan,
    validation: validateDesign({ floor_plan, floors: Number(form.floors || def.floors), plotArea: floor_plan.plot.plotArea, builtUpArea: floor_plan.plot.builtUpArea })
  };
}

export function validateDesign({ floor_plan, builtUpArea }) {
  const roomArea = floor_plan.rooms.reduce((s, r) => s + r.size.area, 0);
  const byFloor = floor_plan.rooms.reduce((acc, r) => { acc[r.floor] = (acc[r.floor] || 0) + r.size.area; return acc; }, {});
  const overlaps = [];
  for (let i = 0; i < floor_plan.rooms.length; i++) for (let j = i + 1; j < floor_plan.rooms.length; j++) {
    const a = floor_plan.rooms[i], b = floor_plan.rooms[j];
    if (a.floor !== b.floor) continue;
    const ax1 = a.position.x - a.size.width / 2, ax2 = a.position.x + a.size.width / 2;
    const az1 = a.position.z - a.size.depth / 2, az2 = a.position.z + a.size.depth / 2;
    const bx1 = b.position.x - b.size.width / 2, bx2 = b.position.x + b.size.width / 2;
    const bz1 = b.position.z - b.size.depth / 2, bz2 = b.position.z + b.size.depth / 2;
    if (ax1 < bx2 && ax2 > bx1 && az1 < bz2 && az2 > bz1) overlaps.push([a.name, b.name]);
  }
  return { valid: roomArea <= builtUpArea && overlaps.length === 0, roomArea: +roomArea.toFixed(2), builtUpArea: +builtUpArea.toFixed(2), byFloor, overlaps };
}

export const DEFAULT_FEATURE_COSTS = { Balcony: 8500, Garden: 6000, Parking: 12000, Terrace: 10000, Staircase: 7500, 'Swimming Pool': 35000 };
export function estimateCost(config) {
  const builtUpArea = Number(config.validation?.builtUpArea || config.floorPlan?.plot?.builtUpArea || ((config.plotSize?.area || 0) * (config.floors || 1)) || 0);
  const area = Math.round(builtUpArea || config.rooms.reduce((s, r) => s + (r.area || r.width * r.depth), 0));
  const costPerSqft = Number(config.costInputs?.costPerSqft || config.costInputs?.baseRatePerSqFt || 180);
  const featureCosts = { ...DEFAULT_FEATURE_COSTS, ...(config.costInputs?.featureCosts || {}) };
  const selectedFeatures = (config.features || []).map(name => ({ name, cost: Number(featureCosts[name] || 0) }));
  const selectedFeatureCosts = selectedFeatures.reduce((s, f) => s + f.cost, 0);
  const baseConstructionCost = Math.round(area * costPerSqft);
  const total = baseConstructionCost + selectedFeatureCosts;
  return { area, builtUpArea: area, costPerSqft, selectedFeatures, selectedFeatureCosts, baseConstructionCost, subtotal: baseConstructionCost, finishes: selectedFeatureCosts, services: 0, contingency: 0, total, formula: 'estimated_cost = built_up_area × cost_per_sqft + selected_feature_costs' };
}
