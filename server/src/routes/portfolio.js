import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/companies/:id/portfolio', async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('builder_portfolio').select('*').eq('company_id', req.params.id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ portfolio: data || [] });
  } catch (e) { next(e); }
});

router.get('/builders/portfolio', requireAuth, requireRole('builder'), async (req, res, next) => {
  try {
    const { data: company, error: companyError } = await supabaseAdmin.from('companies').select('*').eq('profile_id', req.user.id).maybeSingle();
    if (companyError) throw companyError;
    if (!company) return res.json({ company: null, portfolio: [] });
    const { data, error } = await supabaseAdmin.from('builder_portfolio').select('*').eq('company_id', company.id).order('created_at', { ascending: false });
    if (error) throw error;
    res.json({ company, portfolio: data || [] });
  } catch (e) { next(e); }
});

router.post('/builders/portfolio', requireAuth, requireRole('builder'), async (req, res, next) => {
  try {
    const body = z.object({ title: z.string().min(1), description: z.string().optional(), image_path: z.string().min(1), image_url: z.string().url().optional().or(z.literal('')) }).parse(req.body);
    const { data: company, error: companyError } = await supabaseAdmin.from('companies').select('*').eq('profile_id', req.user.id).maybeSingle();
    if (companyError) throw companyError;
    if (!company) return res.status(404).json({ error: 'Builder company not found.' });
    const { data, error } = await supabaseAdmin.from('builder_portfolio').insert({ company_id: company.id, builder_id: req.user.id, title: body.title, description: body.description, image_path: body.image_path, image_url: body.image_url || null }).select().single();
    if (error) throw error;
    res.status(201).json({ item: data });
  } catch (e) { next(e); }
});

router.delete('/builders/portfolio/:id', requireAuth, requireRole('builder', 'admin'), async (req, res, next) => {
  try {
    let query = supabaseAdmin.from('builder_portfolio').delete().eq('id', req.params.id);
    if (req.profile.role === 'builder') query = query.eq('builder_id', req.user.id);
    const { error } = await query;
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default router;
