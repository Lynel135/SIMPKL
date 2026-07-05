import { createClient } from '@supabase/supabase-js';
import { Database } from './database.types';

const supabaseUrl    = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY 
  || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/**
 * Supabase browser client — satu instance per app (singleton).
 *
 * Opsi yang penting untuk kompatibilitas lintas perangkat:
 * - persistSession: true  → session disimpan di localStorage secara otomatis
 * - autoRefreshToken: true → token di-refresh otomatis sebelum expired (tidak perlu manual)
 * - detectSessionInUrl: true → tangkap token dari URL (OAuth / magic link)
 * - storageKey: dikunci ke nama tetap → tidak bentrok jika ada beberapa tab/window
 */
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession:    true,
    autoRefreshToken:  true,
    detectSessionInUrl: true,
    storageKey: 'simpkl-auth-token',  // key tetap, tidak random
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  },
});
