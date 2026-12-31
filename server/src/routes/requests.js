import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { createNotification } from '../lib/notifications.js';

const router = Router();
const STATUSES = ['New', 'Under Review', 'Accepted', 'In Progress', 'Completed', 'Rejected'];
const requestSelect = '*, designs(id,title,design_config), companies(id,company_name,profile_id,location,specialization), reviews(*)';

async function getBuilderCompany(userId) {
  const { data, error } = await supabaseAdmin.from('companies').select('*').eq('profile_id', userId).maybeSingle();
  if (error) throw error;
  return data;
}

async function getRequestForCustomer(id, customerId) {
  const { data, error } = await supabaseAdmin.from('builder_requests').select(requestSelect).eq('id', id).eq('customer_id', customerId).maybeSingle();
  if (error) throw error;
  return data;
}

router.get('/requests/customer', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('builder_requests').select(requestSelect).eq('customer_id', req.user.id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ requests: data || [] });
  } catch (e) { next(e); }
});

router.get('/requests/builder', requireAuth, requireRole('builder'), async (req, res, next) => {
  try {
    const company = await getBuilderCompany(req.user.id);
    if (!company) return res.json({ company: null, requests: [] });
    const { data, error } = await supabaseAdmin.from('builder_requests').select(requestSelect).eq('company_id', company.id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ company, requests: data || [] });
  } catch (e) { next(e); }
});

router.get('/admin/requests', requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('builder_requests').select(requestSelect).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ requests: data || [] });
  } catch (e) { next(e); }
});

router.patch('/requests/:id/status', requireAuth, requireRole('builder', 'admin'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(STATUSES) }).parse(req.body);
    let query = supabaseAdmin.from('builder_requests').select(requestSelect).eq('id', req.params.id);

    if (req.profile.role === 'builder') {
      const company = await getBuilderCompany(req.user.id);
      if (!company) return res.status(404).json({ error: 'Builder company not found.' });
      query = query.eq('company_id', company.id);
    }

    const { data: existing, error: existingError } = await query.maybeSingle();
    if (existingError) throw existingError;
    if (!existing) return res.status(404).json({ error: 'Request not found or not assigned to you.' });

    const { data, error } = await supabaseAdmin.from('builder_requests').update({ status, updated_at: new Date().toISOString() }).eq('id', existing.id).select(requestSelect).single();
    if (error) throw error;

    await createNotification({
      recipient_id: existing.customer_id,
      actor_id: req.user.id,
      builder_request_id: existing.id,
      title: status === 'Accepted' ? 'Builder accepted your request' : status === 'Rejected' ? 'Builder rejected your request' : status === 'Completed' ? 'Project marked completed' : 'Request status updated',
      message: `${existing.companies?.company_name || 'Builder'} updated ${existing.designs?.title || 'your design'} to ${status}.`,
      type: status === 'Accepted' ? 'accepted' : status === 'Rejected' ? 'rejected' : status === 'Completed' ? 'completed' : 'status_update'
    });

    res.json({ request: data });
  } catch (e) { next(e); }
});

router.post('/requests/:id/review', requireAuth, requireRole('customer'), async (req, res, next) => {
  try {
    const body = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().max(1500).optional() }).parse(req.body);
    const request = await getRequestForCustomer(req.params.id, req.user.id);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.status !== 'Completed') return res.status(400).json({ error: 'You can review only after the request is Completed.' });

    const { data, error } = await supabaseAdmin.from('reviews').insert({ builder_request_id: request.id, company_id: request.company_id, customer_id: req.user.id, rating: body.rating, comment: body.comment }).select().single();
    if (error) throw error;

    await createNotification({
      recipient_id: request.companies?.profile_id,
      actor_id: req.user.id,
      builder_request_id: request.id,
      title: 'New customer review',
      message: `A customer left a ${body.rating}-star review for ${request.designs?.title || 'a completed project'}.`,
      type: 'review'
    });

    res.status(201).json({ review: data });
  } catch (e) { next(e); }
});

export default router;
