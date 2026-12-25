import { createCouchClient } from '@couch/core';
import type { SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | undefined;

/** Made on first use, so the other pages work without Supabase settings. */
export const getClient = () => (client ??= createCouchClient({
  url: import.meta.env.VITE_SUPABASE_URL,
  publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
}));
