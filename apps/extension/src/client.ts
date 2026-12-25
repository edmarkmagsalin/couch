/// <reference types="vite/client" />
import { createCouchClient } from '@couch/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { chromeStorage } from './storage';

let client: SupabaseClient | undefined;

/** For extension pages and the service worker, never for content scripts. */
export const getClient = () => (client ??= createCouchClient({
  url: import.meta.env.VITE_SUPABASE_URL,
  publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
}, chromeStorage));
