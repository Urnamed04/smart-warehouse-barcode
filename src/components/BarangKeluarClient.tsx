'use client';

import React from 'react';
import AppShell from '@/components/AppShell';
import StockTransactionForm from '@/components/StockTransactionForm';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import { UserProfile } from '@/types/warehouse';

export default function BarangKeluarClient({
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
          <h1 className="text-2xl font-bold text-slate-900">Barang Keluar</h1>
          <p className="text-sm text-slate-600 mt-1">
            Catat pengeluaran barang dari gudang. Sistem otomatis menolak
            transaksi jika jumlah melebihi stok tersedia.
          </p>
        </div>
        <StockTransactionForm type="keluar" initialBarcode={initialBarcode} />
      </div>
    </AppShell>
  );
}
