'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Package,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import BarcodeScanner from '@/components/BarcodeScanner';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import { MasterBarang, UserProfile } from '@/types/warehouse';
import { getStockStatus, permissions, STOCK_STATUS_META } from '@/lib/rbac';

export default function ScanClient({
  user,
  mode,
}: {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
}) {
  const [item, setItem] = useState<MasterBarang | null>(null);
  const [searchedBarcode, setSearchedBarcode] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleBarcodeDetected(barcode: string) {
    setLoading(true);
    setNotFound(false);
    setError(null);
    setSearchedBarcode(barcode);

    try {
      const res = await fetch(
        `/api/items?barcode=${encodeURIComponent(barcode)}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mencari barang.');
      }
      if (!data.item) {
        setItem(null);
        setNotFound(true);
      } else {
        setItem(data.item as MasterBarang);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghubungi server.'
      );
    } finally {
      setLoading(false);
    }
  }

  const { status: realtimeStatus, retry } = useWarehouseRealtime(mode, () => {
    if (searchedBarcode) {
      handleBarcodeDetected(searchedBarcode);
    }
  });

  const stockStatus = item
    ? getStockStatus(item.stok_saat_ini, item.stok_minimum)
    : null;

  return (
    <AppShell
      user={user}
      mode={mode}
      realtimeStatus={realtimeStatus}
      onRetryRealtime={retry}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Scan Barcode</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pindai barcode barang dengan kamera HP, scanner eksternal, atau
            input manual untuk langsung mencatat barang masuk/keluar.
          </p>
        </div>

        <BarcodeScanner onDetected={handleBarcodeDetected} />

        {loading && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-2 text-sm text-slate-600">
            <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
            Mencari barcode <span className="font-mono">{searchedBarcode}</span>...
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        {notFound && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-amber-900 text-sm sm:text-base">
                  Barcode Belum Terdaftar
                </h3>
                <p className="text-xs sm:text-sm text-amber-800 mt-0.5">
                  Barcode{' '}
                  <span className="font-mono font-semibold">
                    {searchedBarcode}
                  </span>{' '}
                  tidak ditemukan di Master Barang.
                </p>
              </div>
            </div>
            {permissions.canManageItems(user.role) && (
              <Link
                href={`/barang?addBarcode=${encodeURIComponent(searchedBarcode)}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                Daftarkan Barang
              </Link>
            )}
          </div>
        )}

        {item && stockStatus && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Package className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {item.kode_barang} • Barcode: {item.barcode}
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                    {item.nama_barang}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">
                    Kategori: <span className="font-medium">{item.kategori}</span>{' '}
                    • Lokasi Rak:{' '}
                    <span className="font-medium">{item.lokasi_rak || '-'}</span>
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${STOCK_STATUS_META[stockStatus].badgeClass}`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${STOCK_STATUS_META[stockStatus].dotClass}`}
                />
                Stok {STOCK_STATUS_META[stockStatus].label}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-4 border border-slate-200">
              <div>
                <div className="text-xs text-slate-500">Stok Saat Ini</div>
                <div className="text-2xl font-bold text-slate-900">
                  {item.stok_saat_ini}{' '}
                  <span className="text-sm font-medium text-slate-500">
                    {item.satuan}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Stok Minimum</div>
                <div className="text-lg font-semibold text-slate-800 mt-1">
                  {item.stok_minimum} {item.satuan}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-xs text-slate-500">Status Aktif</div>
                <div className="text-sm font-semibold text-slate-800 mt-1.5">
                  {item.status_aktif ? 'Aktif' : 'Nonaktif'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Link
                href={`/barang-masuk?barcode=${encodeURIComponent(item.barcode)}`}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors shadow-xs"
              >
                <ArrowDownToLine className="w-5 h-5" />
                Catat Barang Masuk
              </Link>
              <Link
                href={`/barang-keluar?barcode=${encodeURIComponent(item.barcode)}`}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm transition-colors shadow-xs"
              >
                <ArrowUpFromLine className="w-5 h-5" />
                Catat Barang Keluar
              </Link>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
