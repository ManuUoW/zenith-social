import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { loadConfig } from './config.js';
import logger from './utils/logger.js';

let supabase: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!supabase) {
    const config = loadConfig();
    if (!config.supabase.url || !config.supabase.serviceKey) {
      throw new Error(
        'Supabase not configured. Run `zenith init` to set up your environment.'
      );
    }
    supabase = createClient(config.supabase.url, config.supabase.serviceKey, {
      auth: { persistSession: false },
    });
    logger.info('Supabase client initialized');
  }
  return supabase;
}
