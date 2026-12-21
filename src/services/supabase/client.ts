import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseConfig } from './config';

let cachedClient: SupabaseClient | null = null;
let cachedKey: string | null = null;

/** Mengembalikan instance Supabase client, atau null bila .env belum dikonfigurasi. */
export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const cacheId = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedKey === cacheId) {
    return cachedClient;
  }
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  cachedKey = cacheId;
  return cachedClient;
}
