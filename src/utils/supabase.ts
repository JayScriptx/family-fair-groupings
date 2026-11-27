import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { SimpleEventData } from '../types';

export const SUPABASE_URL = 'https://uiysntwiqmbpphrzcnrq.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVpeXNudHdpcW1icHBocnpjbnJxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3ODQzMjgsImV4cCI6MjExMTM2MDMyOH0._jmwQA3s4GbeJHJwq_jxGLaiguhBc5a1t38TRt98Q-s';

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: {
    params: {
      eventsPerSecond: 20,
    },
  },
});

const EVENT_DOC_ID = 'primary_event';

/**
 * Fetch latest event state from Supabase database
 */
export async function fetchEventFromSupabase(): Promise<SimpleEventData | null> {
  try {
    const { data, error } = await supabase
      .from('family_fair_events')
      .select('data')
      .eq('id', EVENT_DOC_ID)
      .maybeSingle();

    if (error || !data) return null;
    return data.data as SimpleEventData;
  } catch {
    return null;
  }
}

/**
 * Push event state to Supabase database (upsert)
 */
export async function pushEventToSupabase(state: SimpleEventData): Promise<boolean> {
  try {
    const { error } = await supabase.from('family_fair_events').upsert(
      {
        id: EVENT_DOC_ID,
        data: state,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

/**
 * Subscribe to real-time changes across all devices using both Postgres changes & Broadcast channel
 */
export function subscribeToSupabaseChanges(
  onRemoteChange: (updated: SimpleEventData) => void
): () => void {
  const channel = supabase
    .channel('family_fair_live_channel')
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
    .on('broadcast', { event: 'state_update' }, (payload) => {
      if (payload && payload.payload) {
        onRemoteChange(payload.payload as SimpleEventData);
      }
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Fast broadcast to all listening devices
 */
export function broadcastEventState(state: SimpleEventData): void {
  supabase
    .channel('family_fair_live_channel')
    .send({
      type: 'broadcast',
      event: 'state_update',
      payload: state,
    })
    .catch(() => {});
}
