import { Router } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { estimateDesignCost } from '../lib/costing.js';

const router = Router();

function fallbackSuggestions({ design, floorPlan, cost }) {
  const rooms = floorPlan?.rooms || design.design_config?.floorPlan?.rooms || design.design_config?.rooms || [];
  const features = design.design_config?.features || [];
  const houseType = design.design_config?.houseType || 'home';
  const builtUp = Math.round(cost.builtUpArea || 0).toLocaleString();
  const roomArea = Math.round(design.design_config?.validation?.roomArea || rooms.reduce((s, r) => s + Number(r.size?.area || r.area || 0), 0)).toLocaleString();
  return `Design suggestions\n- Your ${houseType} layout uses ${rooms.length} planned rooms across ${design.design_config?.floors || 1} floor(s). Keep high-traffic rooms such as living, dining, and kitchen close to the main entry for better circulation.\n\nSpace optimization\n- Current planned room area is about ${roomArea} sq ft against a built-up capacity of about ${builtUp} sq ft. If circulation feels tight, reduce oversized bedrooms before reducing kitchen or living space.\n- Keep staircase and bathrooms near shared wall zones to reduce service shafts and plumbing runs.\n\nCost optimization\n- Estimated cost follows: ${cost.formula}. Current estimate is $${cost.estimatedCost.toLocaleString()} using $${cost.costPerSqft}/sq ft plus $${cost.selectedFeatureCosts.toLocaleString()} in selected feature costs.\n- To reduce cost, first revisit optional features: ${features.length ? features.join(', ') : 'no optional features selected'}.\n\nMaterial suggestions\n- Use durable exterior wall finishes, anti-skid flooring in wet zones, and modular cabinetry in kitchen areas to control labor and replacement costs.\n\nInterior theme suggestions\n- The selected theme is ${design.design_config?.interiorTheme || 'Personalized'}. Keep one accent material, one neutral wall tone, and consistent flooring transitions for a premium look.\n\nBuilder matching explanation\n- Builders should be matched by verified status, location, specialization, house type experience, and portfolio projects similar to ${houseType}.`;
}

router.post('/ai/suggestions/:designId', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const { data: design, error } = await supabaseAdmin.from('designs').select('*, floor_plans(*)').eq('id', req.params.designId).eq('customer_id', req.user.id).maybeSingle();
    if (error) throw error;
    if (!design) return res.status(404).json({ error: 'Design not found.' });
    const floorPlan = design.floor_plans?.[0]?.plan_data || design.design_config?.floorPlan || null;
    const cost = estimateDesignCost(design.design_config, floorPlan);
    const prompt = `You are HomeVista AI. Use only the saved design_config and floor_plan data below. Do not ask the customer to edit JSON manually. Produce concise, customer-friendly sections with these exact headings: Design suggestions, Space optimization, Cost optimization, Material suggestions, Interior theme suggestions, Builder matching explanation. Cost formula is: estimated_cost = built_up_area × cost_per_sqft + selected_feature_costs.\n\nCost data: ${JSON.stringify(cost)}\n\ndesign_config: ${JSON.stringify(design.design_config)}\n\nfloor_plan: ${JSON.stringify(floorPlan)}`;

    let suggestions;
    let source = 'fallback';
    if (process.env.GEMINI_API_KEY) {
      try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        const result = await model.generateContent(prompt);
        suggestions = result.response.text();
        source = 'gemini';
      } catch (geminiError) {
        console.error('Gemini failed, using fallback:', geminiError.message);
        suggestions = fallbackSuggestions({ design, floorPlan, cost });
      }
    } else {
      suggestions = fallbackSuggestions({ design, floorPlan, cost });
    }

    await supabaseAdmin.from('ai_suggestions').insert({ design_id: design.id, customer_id: req.user.id, prompt, response: suggestions });
    res.json({ suggestions, source, cost });
  } catch (e) { next(e); }
});

export default router;
