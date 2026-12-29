'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';

export type RealtimeStatus = 'connected' | 'reconnecting' | 'disconnected';

export function useWarehouseRealtime(
  mode: 'supabase' | 'local_demo',
  onUpdate: () => void
) {
  const [status, setStatus] = useState<RealtimeStatus>('connected');
  const [retryCounter, setRetryCounter] = useState(0);
  const onUpdateRef = useRef(onUpdate);

  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const retry = useCallback(() => {
    setStatus('reconnecting');
    setRetryCounter((c) => c + 1);
  }, []);

  useEffect(() => {
    if (mode === 'supabase' && isSupabaseConfigured()) {
      const supabase = createSupabaseBrowserClient();
      const channel = supabase
        .channel(`warehouse-realtime-${retryCounter}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'master_barang' },
          () => onUpdateRef.current()
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'transaksi_stok' },
          () => onUpdateRef.current()
        )
        .subscribe((subStatus) => {
          if (subStatus === 'SUBSCRIBED') {
            setStatus('connected');
          } else if (
            subStatus === 'CHANNEL_ERROR' ||
            subStatus === 'TIMED_OUT' ||
            subStatus === 'CLOSED'
          ) {
            setStatus('disconnected');
          }
        });

      return () => {
        supabase.removeChannel(channel);
      };
    }

    // Local Demo Mode: Server-Sent Events
    const es = new EventSource('/api/realtime');

    es.addEventListener('connected', () => {
      setStatus('connected');
    });

    es.addEventListener('warehouse_update', () => {
      onUpdateRef.current();
    });

    es.onerror = () => {
      setStatus('disconnected');
    };

    return () => {
      es.close();
    };
  }, [mode, retryCounter]);

  return { status, retry };
}
