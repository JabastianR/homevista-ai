import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createNotification } from '../lib/notifications.js';

const router = Router();
const STATUSES = ['New', 'Under Review', 'Accepted', 'In Progress', 'Completed', 'Rejected'];

router.get('/builders/public', async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('companies').select('id,company_name,location,specialization,experience_years,description,verified').eq('verified', true).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ builders: data || [] });
  } catch (e) { next(e); }
});

router.get('/builders/dashboard', requireAuth, requireRole('builder'), async (req, res, next) => {
  try {
    const { data: profile, error } = await supabaseAdmin.from('companies').select('*').eq('profile_id', req.user.id).maybeSingle();
    if (error) throw error;
    if (!profile) return res.json({ profile: null, requests: [] });
    const { data: requests, error: re } = await supabaseAdmin.from('builder_requests').select('*, designs(title, design_config), reviews(*)').eq('company_id', profile.id).order('created_at', { ascending: false });
    if (re) throw re;
    res.json({ profile, requests: requests || [] });
  } catch (e) { next(e); }
});

router.patch('/builders/requests/:id/status', requireAuth, requireRole('builder'), async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    const { data: builder } = await supabaseAdmin.from('companies').select('id,company_name').eq('profile_id', req.user.id).single();
    const { data: existing } = await supabaseAdmin.from('builder_requests').select('*, designs(title)').eq('id', req.params.id).eq('company_id', builder.id).maybeSingle();
    if (!existing) return res.status(404).json({ error: 'Request not found or not assigned to you.' });
    const { data, error } = await supabaseAdmin.from('builder_requests').update({ status }).eq('id', req.params.id).eq('company_id', builder.id).select().single();
    if (error) throw error;
    await createNotification({ recipient_id: existing.customer_id, actor_id: req.user.id, builder_request_id: existing.id, title: 'Request status updated', message: `${builder.company_name} updated ${existing.designs?.title || 'your request'} to ${status}.`, type: 'status_update' });
    res.json({ request: data });
  } catch (e) { next(e); }
});

export default router;
