import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  /** The publishable key. Never put a secret or `service_role` key in an app. */
  publishableKey: string;
}

/**
 * `storage` keeps the session. Web apps can use the default. The extension must
 * pass one backed by `chrome.storage`, or the host page could read the token.
 */
export function createCouchClient(
  { url, publishableKey }: SupabaseConfig,
  storage?: SupportedStorage,
): SupabaseClient {
  if (!url || !publishableKey) throw new Error('Supabase URL and publishable key are required');
  return createClient(url, publishableKey, { auth: { storage, detectSessionInUrl: false } });
}
