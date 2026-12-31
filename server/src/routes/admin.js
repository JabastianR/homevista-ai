import { Router } from 'express'; import { supabaseAdmin } from '../lib/supabase.js'; import { requireAuth, requireRole } from '../middleware/auth.js';
const router=Router();
router.get('/admin/builders', requireAuth, requireRole('admin'), async(_req,res,next)=>{try{const {data,error}=await supabaseAdmin.from('companies').select('*, profiles(full_name,email,phone)').order('created_at',{ascending:false}); if(error) throw error; res.json({builders:data});}catch(e){next(e)}});
router.patch('/admin/builders/:id/verify', requireAuth, requireRole('admin'), async(req,res,next)=>{try{const {verified}=req.body; const {data,error}=await supabaseAdmin.from('companies').update({verified:Boolean(verified),verified_at:Boolean(verified)?new Date().toISOString():null,verified_by:req.user.id}).eq('id',req.params.id).select().single(); if(error) throw error; res.json({builder:data});}catch(e){next(e)}});
export default router;
