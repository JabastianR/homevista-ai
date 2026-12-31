import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { estimateDesignCost } from '../lib/costing.js';

const router = Router();
const requestSelect = '*, designs(id,title,design_config), companies(id,company_name,verified,profile_id)';
const statuses = ['New', 'Under Review', 'Accepted', 'In Progress', 'Completed', 'Rejected'];

function countsBy(items, getter) {
  return items.reduce((acc, item) => {
    const key = getter(item) || 'Unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}
function toChart(counts) { return Object.entries(counts).map(([name, value]) => ({ name, value })); }
function requestCost(req) { return estimateDesignCost(req.design_snapshot || req.designs?.design_config || {}).estimatedCost || 0; }

router.get('/reports/customer', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const designId = req.query.design_id;
    let designQuery = supabaseAdmin.from('designs').select('*, floor_plans(*), ai_suggestions(response,created_at)').eq('customer_id', req.user.id).order('updated_at', { ascending: false });
    if (designId) designQuery = designQuery.eq('id', designId);
    const { data: designs, error: designError } = await designQuery;
    if (designError) throw designError;
    const selected = designs?.[0] || null;
    const floorPlan = selected?.floor_plans?.[0]?.plan_data || selected?.design_config?.floorPlan || null;
    const cost = selected ? estimateDesignCost(selected.design_config, floorPlan) : null;
    const rooms = floorPlan?.rooms || selected?.design_config?.rooms || [];
    const roomsArea = rooms.map(r => ({ name: r.name, area: Number(r.size?.area || r.area || 0), floor: r.floor || 1 }));
    const areaByFloor = toChart(countsBy(rooms, r => `Floor ${r.floor || 1}`)).map(x => ({ ...x, area: rooms.filter(r => `Floor ${r.floor || 1}` === x.name).reduce((s, r) => s + Number(r.size?.area || r.area || 0), 0) }));
    const { data: requests, error: reqError } = await supabaseAdmin.from('builder_requests').select(requestSelect).eq('customer_id', req.user.id).order('created_at', { ascending: false });
    if (reqError) throw reqError;
    res.json({
      design: selected,
      designSummary: selected ? { title: selected.title, houseType: selected.design_config?.houseType, floors: selected.design_config?.floors, roofType: selected.design_config?.roofType, interiorTheme: selected.design_config?.interiorTheme, features: selected.design_config?.features || [] } : null,
      floorPlanSummary: { roomCount: rooms.length, rooms: roomsArea, areaByFloor },
      areaUtilization: selected ? { builtUpArea: cost.builtUpArea, plannedRoomArea: selected.design_config?.validation?.roomArea || roomsArea.reduce((s, r) => s + r.area, 0), plotArea: selected.design_config?.plotSize?.area || floorPlan?.plot?.plotArea || 0 } : null,
      costEstimate: cost,
      budgetBreakdown: cost ? [{ name: 'Base Construction', value: cost.baseConstructionCost }, { name: 'Selected Features', value: cost.selectedFeatureCosts }] : [],
      aiSummary: selected?.ai_suggestions?.[0]?.response || 'No AI summary generated yet.',
      requests: requests || []
    });
  } catch (e) { next(e); }
});

router.get('/reports/builder', requireAuth, requireRole('builder'), async (req, res, next) => {
  try {
    const { data: company, error: companyError } = await supabaseAdmin.from('companies').select('*').eq('profile_id', req.user.id).maybeSingle();
    if (companyError) throw companyError;
    if (!company) return res.json({ company: null, stats: {}, statusDistribution: [], revenueEstimate: 0 });
    const { data: requests, error } = await supabaseAdmin.from('builder_requests').select(requestSelect).eq('company_id', company.id);
    if (error) throw error;
    const list = requests || [];
    const completed = list.filter(r => r.status === 'Completed');
    const revenueEstimate = list.filter(r => ['Accepted', 'In Progress', 'Completed'].includes(r.status)).reduce((s, r) => s + requestCost(r), 0);
    const statusCounts = statuses.reduce((acc, s) => ({ ...acc, [s]: list.filter(r => r.status === s).length }), {});
    res.json({ company, stats: { totalRequests: list.length, completedRequests: completed.length, completionRate: list.length ? Math.round((completed.length / list.length) * 100) : 0, revenueEstimate }, statusDistribution: toChart(statusCounts), requests: list });
  } catch (e) { next(e); }
});

router.get('/reports/admin', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const [{ count: totalUsers }, { count: totalBuilders }, { count: verifiedBuilders }, { count: totalDesigns }, { count: totalRequests }] = await Promise.all([
      supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('companies').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('companies').select('*', { count: 'exact', head: true }).eq('verified', true),
      supabaseAdmin.from('designs').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('builder_requests').select('*', { count: 'exact', head: true })
    ]);
    const { data: designs, error: designError } = await supabaseAdmin.from('designs').select('design_config');
    if (designError) throw designError;
    const { data: requests, error: reqError } = await supabaseAdmin.from('builder_requests').select('status');
    if (reqError) throw reqError;
    const popularHouseTypes = toChart(countsBy(designs || [], d => d.design_config?.houseType));
    const statusDistribution = toChart(countsBy(requests || [], r => r.status));
    res.json({ totals: { totalUsers, totalBuilders, verifiedBuilders, totalDesigns, totalRequests }, popularHouseTypes, statusDistribution });
  } catch (e) { next(e); }
});

export default router;
