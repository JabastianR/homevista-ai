import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createNotification } from '../lib/notifications.js';

const router = Router();
const jsonObject = z.record(z.any());
const designSchema = z.object({ title: z.string().min(1), design_config: jsonObject, floor_plan: jsonObject.optional() });

const selectDesign = '*, floor_plans(*)';

function floorPlanFromConfig(config, explicit) {
  return explicit || config.floorPlan || config.floor_plan || { rooms: config.rooms || [], generatedFrom: 'design_config' };
}

async function saveFloorPlan({ designId, customerId, planData }) {
  const { data: existing, error: existingError } = await supabaseAdmin.from('floor_plans').select('id').eq('design_id', designId).maybeSingle();
  if (existingError) throw existingError;
  if (existing) {
    const { data, error } = await supabaseAdmin.from('floor_plans').update({ plan_data: planData, updated_at: new Date().toISOString() }).eq('id', existing.id).select().single();
    if (error) throw error;
    return data;
  }
  const { data, error } = await supabaseAdmin.from('floor_plans').insert({ design_id: designId, customer_id: customerId, plan_data: planData }).select().single();
  if (error) throw error;
  return data;
}

router.get('/designs', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('designs').select(selectDesign).eq('customer_id', req.user.id).order('updated_at', { ascending: false });
    if (error) throw error;
    res.json({ designs: data || [] });
  } catch (e) { next(e); }
});

router.get('/designs/:id', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('designs').select(selectDesign).eq('id', req.params.id).eq('customer_id', req.user.id).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Design not found.' });
    res.json({ design: data });
  } catch (e) { next(e); }
});

router.post('/designs', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const body = designSchema.parse(req.body);
    const floorPlan = floorPlanFromConfig(body.design_config, body.floor_plan);
    const designConfig = { ...body.design_config, floorPlan };
    const { data: design, error } = await supabaseAdmin.from('designs').insert({ customer_id: req.user.id, title: body.title, design_config: designConfig }).select().single();
    if (error) throw error;
    const savedPlan = await saveFloorPlan({ designId: design.id, customerId: req.user.id, planData: floorPlan });
    res.status(201).json({ design: { ...design, floor_plans: [savedPlan] } });
  } catch (e) { next(e); }
});

router.put('/designs/:id', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const body = designSchema.parse(req.body);
    const floorPlan = floorPlanFromConfig(body.design_config, body.floor_plan);
    const designConfig = { ...body.design_config, floorPlan };
    const { data: design, error } = await supabaseAdmin.from('designs').update({ title: body.title, design_config: designConfig, updated_at: new Date().toISOString() }).eq('id', req.params.id).eq('customer_id', req.user.id).select().single();
    if (error) throw error;
    const savedPlan = await saveFloorPlan({ designId: design.id, customerId: req.user.id, planData: floorPlan });
    res.json({ design: { ...design, floor_plans: [savedPlan] } });
  } catch (e) { next(e); }
});

router.delete('/designs/:id', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin.from('designs').delete().eq('id', req.params.id).eq('customer_id', req.user.id);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/designs/:id/3d-config', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const { data: design, error: designError } = await supabaseAdmin.from('designs').select('id').eq('id', req.params.id).eq('customer_id', req.user.id).maybeSingle();
    if (designError) throw designError;
    if (!design) return res.status(404).json({ error: 'Design not found.' });
    const { data, error } = await supabaseAdmin.from('design_3d_configs').select('*').eq('design_id', req.params.id).maybeSingle();
    if (error) throw error;
    res.json({ config: data });
  } catch (e) { next(e); }
});

router.put('/designs/:id/3d-config', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const viewConfig = z.record(z.any()).parse(req.body.view_config || {});
    const { data: design, error: designError } = await supabaseAdmin.from('designs').select('id').eq('id', req.params.id).eq('customer_id', req.user.id).maybeSingle();
    if (designError) throw designError;
    if (!design) return res.status(404).json({ error: 'Design not found.' });

    const { data: existing, error: existingError } = await supabaseAdmin.from('design_3d_configs').select('id').eq('design_id', req.params.id).maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      const { data, error } = await supabaseAdmin.from('design_3d_configs').update({ view_config: viewConfig, updated_at: new Date().toISOString() }).eq('id', existing.id).select().single();
      if (error) throw error;
      return res.json({ config: data });
    }
    const { data, error } = await supabaseAdmin.from('design_3d_configs').insert({ design_id: req.params.id, customer_id: req.user.id, view_config: viewConfig }).select().single();
    if (error) throw error;
    res.status(201).json({ config: data });
  } catch (e) { next(e); }
});

router.post('/designs/:id/request-builder', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const { company_id, message } = req.body;
    if (!company_id) return res.status(400).json({ error: 'Select a verified builder.' });

    const { data: company, error: companyError } = await supabaseAdmin.from('companies').select('id,profile_id,company_name,verified').eq('id', company_id).eq('verified', true).maybeSingle();
    if (companyError) throw companyError;
    if (!company) return res.status(400).json({ error: 'Builder is not verified.' });

    const { data: design, error: designError } = await supabaseAdmin.from('designs').select(selectDesign).eq('id', req.params.id).eq('customer_id', req.user.id).maybeSingle();
    if (designError) throw designError;
    if (!design) return res.status(404).json({ error: 'Design not found.' });

    const snapshot = { ...design.design_config, floorPlan: design.floor_plans?.[0]?.plan_data || design.design_config?.floorPlan };
    const { data, error } = await supabaseAdmin.from('builder_requests').insert({ design_id: design.id, customer_id: req.user.id, company_id, message, status: 'New', design_snapshot: snapshot }).select().single();
    if (error) throw error;
    await createNotification({
      recipient_id: company.profile_id,
      actor_id: req.user.id,
      builder_request_id: data.id,
      title: 'New builder request',
      message: `A customer submitted ${design.title} to ${company.company_name}.`,
      type: 'new_request'
    });
    res.status(201).json({ request: data });
  } catch (e) { next(e); }
});

export default router;
