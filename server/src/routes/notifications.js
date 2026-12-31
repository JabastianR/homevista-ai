import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('notifications').select('*, builder_requests(status, designs(title), companies(company_name))').eq('recipient_id', req.user.id).order('created_at', { ascending: false }).limit(30);
    if (error) throw error;
    res.json({ notifications: data || [] });
  } catch (e) { next(e); }
});

router.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', req.params.id).eq('recipient_id', req.user.id).select().single();
    if (error) throw error;
    res.json({ notification: data });
  } catch (e) { next(e); }
});

router.post('/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin.from('notifications').update({ read_at: new Date().toISOString() }).eq('recipient_id', req.user.id).is('read_at', null);
    if (error) throw error;
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default router;
