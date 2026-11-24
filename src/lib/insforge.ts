// Re-export Supabase-backed clients with InsForge-compatible API
import { supabase, supabaseAdmin } from './supabase';

export const insforge = supabase;
export const insforgeAdmin = supabaseAdmin;

export { supabase, supabaseAdmin };
