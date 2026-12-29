'use client';

import React from 'react';
import AppShell from '@/components/AppShell';
import StockTransactionForm from '@/components/StockTransactionForm';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import { UserProfile } from '@/types/warehouse';

export default function BarangMasukClient({
  user,
  mode,
  initialBarcode,
}: {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
  initialBarcode: string;
}) {
  const { status, retry } = useWarehouseRealtime(mode, () => {});

  return (
    <AppShell
      user={user}
      mode={mode}
      realtimeStatus={status}
      onRetryRealtime={retry}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Barang Masuk</h1>
          <p className="text-sm text-slate-600 mt-1">
            Catat penerimaan barang ke gudang. Stok akan bertambah secara
            otomatis dan realtime.
          </p>
        </div>
        <StockTransactionForm type="masuk" initialBarcode={initialBarcode} />
      </div>
    </AppShell>
  );
}
