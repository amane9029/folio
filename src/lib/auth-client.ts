import { supabaseAdmin } from '@/lib/supabase';

export function createAuthServerClient() {
  return supabaseAdmin;
}
