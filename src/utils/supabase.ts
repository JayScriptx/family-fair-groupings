import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { SimpleEventData } from '../types';

const SUPABASE_CONFIG_STORAGE_KEY = 'family_fair_supabase_config';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export function loadSupabaseConfig(): SupabaseConfig {
  const envUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

  try {
    const raw = localStorage.getItem(SUPABASE_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.url && parsed.anonKey) {
        return { url: parsed.url, anonKey: parsed.anonKey };
      }
    }
  } catch {
    // ignore
  }

  return { url: envUrl, anonKey: envKey };
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  localStorage.setItem(SUPABASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const config = loadSupabaseConfig();
  if (!config.url || !config.anonKey) return null;

  const currentKey = `${config.url}::${config.anonKey}`;
  if (cachedClient && cachedConfigKey === currentKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(config.url, config.anonKey);
    cachedConfigKey = currentKey;
    return cachedClient;
  } catch {
    return null;
  }
}

const EVENT_DOC_ID = 'primary_event';

/**
 * Fetch latest event state from Supabase
 */
export async function fetchEventFromSupabase(): Promise<SimpleEventData | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from('family_fair_events')
      .select('data')
      .eq('id', EVENT_DOC_ID)
      .single();

    if (error || !data) return null;
    return data.data as SimpleEventData;
  } catch {
    return null;
  }
}

/**
 * Push event state to Supabase (upsert)
 */
export async function pushEventToSupabase(state: SimpleEventData): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client.from('family_fair_events').upsert({
      id: EVENT_DOC_ID,
      data: state,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Subscribe to real-time changes across devices
 */
export function subscribeToSupabaseChanges(
  onRemoteChange: (updated: SimpleEventData) => void
): (() => void) | null {
  const client = getSupabaseClient();
  if (!client) return null;

  const channel = client
    .channel('family_fair_realtime')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'family_fair_events',
        filter: `id=eq.${EVENT_DOC_ID}`,
      },
      (payload) => {
        if (payload.new && (payload.new as any).data) {
          onRemoteChange((payload.new as any).data as SimpleEventData);
        }
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
