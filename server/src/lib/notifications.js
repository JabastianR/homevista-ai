import { supabaseAdmin } from './supabase.js';

export async function createNotification({ recipient_id, actor_id = null, builder_request_id = null, title, message, type = 'request_update' }) {
  if (!recipient_id || !title || !message) return null;
  const { data, error } = await supabaseAdmin.from('notifications').insert({ recipient_id, actor_id, builder_request_id, title, message, type }).select().single();
  if (error) {
    console.error('Notification create failed:', error.message);
    return null;
  }
  return data;
}
