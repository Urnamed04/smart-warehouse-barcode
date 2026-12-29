'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Filter, History } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import { TransaksiStok, UserProfile } from '@/types/warehouse';
import { formatDateTimeID, permissions } from '@/lib/rbac';

export default function TransaksiClient({
  user,
  mode,
}: {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
}) {
  const [transactions, setTransactions] = useState<TransaksiStok[]>([]);
  const [loading, setLoading] = useState(true);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'masuk' | 'keluar'>('all');
  const [userFilter, setUserFilter] = useState('all');
  const [itemFilter, setItemFilter] = useState('');

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await fetch('/api/transactions');
      const data = await res.json();
      if (res.ok && Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const { status: realtimeStatus, retry } = useWarehouseRealtime(
    mode,
    fetchTransactions
  );

  const uniqueUsers = useMemo(() => {
    return Array.from(
      new Set(transactions.map((t) => t.dilakukan_oleh_nama).filter(Boolean))
    ).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = itemFilter.trim().toLowerCase();
    return transactions.filter((tx) => {
      const txDate = tx.created_at.slice(0, 10);
      if (dateFrom && txDate < dateFrom) return false;
      if (dateTo && txDate > dateTo) return false;
      if (typeFilter !== 'all' && tx.tipe_transaksi !== typeFilter) return false;
      if (userFilter !== 'all' && tx.dilakukan_oleh_nama !== userFilter)
        return false;
      if (
        q &&
        !(tx.nama_barang || '').toLowerCase().includes(q) &&
        !tx.barcode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, dateFrom, dateTo, typeFilter, userFilter, itemFilter]);

  function handleExportCsv() {
    const headers = [
      'Waktu',
      'Barcode',
      'Kode Barang',
      'Nama Barang',
      'Tipe Transaksi',
      'Jumlah',
      'Satuan',
      'Stok Sebelum',
      'Stok Sesudah',
      'Sumber/Tujuan',
      'Catatan',
      'Dilakukan Oleh',
    ];

    const escapeCsv = (val: string | number) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };

    const rows = filtered.map((tx) =>
      [
        formatDateTimeID(tx.created_at),
        tx.barcode,
        tx.kode_barang ?? '',
        tx.nama_barang ?? '',
        tx.tipe_transaksi.toUpperCase(),
        tx.jumlah,
        tx.satuan ?? 'pcs',
        tx.stok_sebelum,
        tx.stok_sesudah,
        tx.tujuan_atau_sumber,
        tx.catatan,
        tx.dilakukan_oleh_nama,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `histori-transaksi-gudang-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell
      user={user}
      mode={mode}
      realtimeStatus={realtimeStatus}
      onRetryRealtime={retry}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <History className="w-6 h-6 text-blue-600" />
              Histori Transaksi
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {user.role === 'petugas_gudang'
                ? 'Menampilkan riwayat transaksi yang Anda lakukan.'
                : 'Audit lengkap seluruh pergerakan stok masuk dan keluar.'}
            </p>
          </div>

          {permissions.canExportReports(user.role) && (
            <button
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 shadow-xs"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5" /> Filter Transaksi
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Tipe Transaksi
              </label>
              <select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as 'all' | 'masuk' | 'keluar')
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="all">Semua Tipe</option>
                <option value="masuk">Barang Masuk</option>
                <option value="keluar">Barang Keluar</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Pengguna
              </label>
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="all">Semua Pengguna</option>
                {uniqueUsers.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Cari Barang / Barcode
              </label>
              <input
                type="text"
                value={itemFilter}
                onChange={(e) => setItemFilter(e.target.value)}
                placeholder="Nama atau barcode..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Waktu</th>
                  <th className="py-3 px-4 font-semibold">Barang</th>
                  <th className="py-3 px-4 font-semibold">Tipe</th>
                  <th className="py-3 px-4 font-semibold text-right">Jumlah</th>
                  <th className="py-3 px-4 font-semibold">Stok Sebelum → Sesudah</th>
                  <th className="py-3 px-4 font-semibold">Sumber / Tujuan</th>
                  <th className="py-3 px-4 font-semibold">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Memuat histori transaksi...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Tidak ada transaksi yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTimeID(tx.created_at)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {tx.nama_barang}
                        </div>
                        <div className="text-xs font-mono text-slate-400">
                          {tx.barcode}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            tx.tipe_transaksi === 'masuk'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {tx.tipe_transaksi === 'masuk' ? 'Masuk' : 'Keluar'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {tx.tipe_transaksi === 'masuk' ? '+' : '-'}
                        {tx.jumlah}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          {tx.satuan}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className="text-slate-500">{tx.stok_sebelum}</span>{' '}
                        →{' '}
                        <span className="font-bold text-slate-900">
                          {tx.stok_sesudah}
                        </span>{' '}
                        <span className="text-slate-400">{tx.satuan}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <div className="font-medium">{tx.tujuan_atau_sumber}</div>
                        {tx.catatan && (
                          <div className="text-slate-400 mt-0.5">
                            {tx.catatan}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {tx.dilakukan_oleh_nama}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
