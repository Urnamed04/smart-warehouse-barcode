'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Package,
  Layers,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  XCircle,
  BrainCircuit,
  ScanBarcode,
  ArrowRight,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import AppShell from '@/components/AppShell';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import { MasterBarang, TransaksiStok, UserProfile } from '@/types/warehouse';
import {
  formatDateTimeID,
  getStockStatus,
  permissions,
  STOCK_STATUS_META,
} from '@/lib/rbac';

export default function DashboardClient({
  user,
  mode,
}: {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
}) {
  const [items, setItems] = useState<MasterBarang[]>([]);
  const [transactions, setTransactions] = useState<TransaksiStok[]>([]);
  const [chartDays, setChartDays] = useState<7 | 14 | 30>(14);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<string>('');

  const fetchDashboardData = useCallback(async () => {
    try {
      const [itemsRes, txRes] = await Promise.all([
        fetch('/api/items'),
        fetch('/api/transactions'),
      ]);
      const itemsJson = await itemsRes.json();
      const txJson = await txRes.json();

      if (itemsRes.ok && Array.isArray(itemsJson.items)) {
        setItems(itemsJson.items);
      }
      if (txRes.ok && Array.isArray(txJson.transactions)) {
        setTransactions(txJson.transactions);
      }
      setLastUpdated(new Date().toISOString());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const { status: realtimeStatus, retry } = useWarehouseRealtime(
    mode,
    fetchDashboardData
  );

  const metrics = useMemo(() => {
    const activeItems = items.filter((i) => i.status_aktif);
    const totalJenis = activeItems.length;
    const totalStok = activeItems.reduce((acc, i) => acc + i.stok_saat_ini, 0);
    const barangMenipis = activeItems.filter(
      (i) => getStockStatus(i.stok_saat_ini, i.stok_minimum) === 'menipis'
    );
    const barangHabis = activeItems.filter(
      (i) => getStockStatus(i.stok_saat_ini, i.stok_minimum) === 'habis'
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    const todayTx = transactions.filter(
      (tx) => tx.created_at.slice(0, 10) === todayStr
    );
    const masukHariIni = todayTx
      .filter((tx) => tx.tipe_transaksi === 'masuk')
      .reduce((acc, tx) => acc + tx.jumlah, 0);
    const keluarHariIni = todayTx
      .filter((tx) => tx.tipe_transaksi === 'keluar')
      .reduce((acc, tx) => acc + tx.jumlah, 0);

    return {
      totalJenis,
      totalStok,
      masukHariIni,
      keluarHariIni,
      barangMenipis,
      barangHabis,
      perluRestock: [...barangHabis, ...barangMenipis],
    };
  }, [items, transactions]);

  const chartData = useMemo(() => {
    const buckets: { dateKey: string; label: string; masuk: number; keluar: number }[] = [];
    const now = new Date();
    for (let d = chartDays - 1; d >= 0; d--) {
      const dt = new Date(now);
      dt.setDate(dt.getDate() - d);
      const dateKey = dt.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
      }).format(dt);
      buckets.push({ dateKey, label, masuk: 0, keluar: 0 });
    }

    const bucketMap = new Map(buckets.map((b) => [b.dateKey, b]));
    for (const tx of transactions) {
      const key = tx.created_at.slice(0, 10);
      const b = bucketMap.get(key);
      if (b) {
        if (tx.tipe_transaksi === 'masuk') b.masuk += tx.jumlah;
        else b.keluar += tx.jumlah;
      }
    }
    return buckets;
  }, [transactions, chartDays]);

  return (
    <AppShell
      user={user}
      mode={mode}
      realtimeStatus={realtimeStatus}
      onRetryRealtime={retry}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Dashboard Gudang Realtime
            </h1>
            <p className="text-sm text-slate-600 mt-0.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {lastUpdated
                ? `Pembaruan terakhir: ${formatDateTimeID(lastUpdated)}`
                : 'Memuat data...'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {permissions.canDoStockTransaction(user.role) && (
              <Link
                href="/scan"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-xs"
              >
                <ScanBarcode className="w-4 h-4" />
                Scan Barcode
              </Link>
            )}
            {permissions.canViewKMeans(user.role) && (
              <Link
                href="/kmeans"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 shadow-xs"
              >
                <BrainCircuit className="w-4 h-4 text-blue-300" />
                Analisis K-Means
              </Link>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Jenis Barang</span>
              <Package className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : metrics.totalJenis}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Item aktif</div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Stok</span>
              <Layers className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {loading ? '...' : metrics.totalStok.toLocaleString('id-ID')}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Unit tersedia</div>
          </div>

          <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-emerald-700 text-xs font-medium">
              <span>Masuk Hari Ini</span>
              <ArrowDownToLine className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-2">
              +{loading ? '...' : metrics.masukHariIni}
            </div>
            <div className="text-[11px] text-emerald-600/80 mt-0.5">
              Penerimaan hari ini
            </div>
          </div>

          <div className="bg-white rounded-xl border border-rose-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-rose-700 text-xs font-medium">
              <span>Keluar Hari Ini</span>
              <ArrowUpFromLine className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-2xl font-bold text-rose-700 mt-2">
              -{loading ? '...' : metrics.keluarHariIni}
            </div>
            <div className="text-[11px] text-rose-600/80 mt-0.5">
              Pengeluaran hari ini
            </div>
          </div>

          <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-xs">
            <div className="flex items-center justify-between text-amber-700 text-xs font-medium">
              <span>Stok Menipis</span>
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-amber-700 mt-2">
              {loading ? '...' : metrics.barangMenipis.length}
            </div>
            <div className="text-[11px] text-amber-600/80 mt-0.5">
              Di bawah minimum
            </div>
          </div>

          <div className="bg-white rounded-xl border border-rose-300 bg-rose-50/40 p-4 shadow-xs">
            <div className="flex items-center justify-between text-rose-800 text-xs font-medium">
              <span>Stok Habis</span>
              <XCircle className="w-4 h-4 text-rose-600" />
            </div>
            <div className="text-2xl font-bold text-rose-800 mt-2">
              {loading ? '...' : metrics.barangHabis.length}
            </div>
            <div className="text-[11px] text-rose-700/80 mt-0.5">
              Stok bernilai 0
            </div>
          </div>
        </div>

        {/* Chart & Restock List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-slate-900 text-base">
                  Grafik Pergerakan Barang Masuk &amp; Keluar
                </h2>
                <p className="text-xs text-slate-500">
                  Ringkasan volume transaksi harian
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
                {([7, 14, 30] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setChartDays(d)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      chartDays === d
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {d} Hari
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="masuk"
                    name="Barang Masuk"
                    fill="#059669"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="keluar"
                    name="Barang Keluar"
                    fill="#e11d48"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Barang Perlu Segera Diisi */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-slate-900 text-base">
                Perlu Segera Diisi
              </h2>
              <Link
                href="/barang"
                className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                Lihat Semua <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto max-h-64">
              {metrics.perluRestock.length === 0 ? (
                <div className="text-sm text-slate-500 py-8 text-center">
                  Semua stok barang dalam kondisi aman.
                </div>
              ) : (
                metrics.perluRestock.map((item) => {
                  const st = getStockStatus(
                    item.stok_saat_ini,
                    item.stok_minimum
                  );
                  const meta = STOCK_STATUS_META[st];
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-slate-900 truncate">
                          {item.nama_barang}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Sisa: <span className="font-bold">{item.stok_saat_ini}</span>{' '}
                          / Min: {item.stok_minimum} {item.satuan}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Transaksi Terbaru */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900 text-base">
                Transaksi Terbaru
              </h2>
              <p className="text-xs text-slate-500">
                {user.role === 'petugas_gudang'
                  ? 'Menampilkan transaksi yang Anda catat'
                  : 'Seluruh aktivitas keluar masuk barang terbaru'}
              </p>
            </div>
            <Link
              href="/transaksi"
              className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              Histori Lengkap <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">Waktu</th>
                  <th className="py-2.5 px-3">Barang</th>
                  <th className="py-2.5 px-3">Tipe</th>
                  <th className="py-2.5 px-3 text-right">Jumlah</th>
                  <th className="py-2.5 px-3">Stok</th>
                  <th className="py-2.5 pl-3">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.slice(0, 8).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTimeID(tx.created_at)}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 text-xs sm:text-sm">
                        {tx.nama_barang}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {tx.barcode}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                          tx.tipe_transaksi === 'masuk'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {tx.tipe_transaksi === 'masuk' ? 'Masuk' : 'Keluar'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                      {tx.tipe_transaksi === 'masuk' ? '+' : '-'}
                      {tx.jumlah} {tx.satuan}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {tx.stok_sebelum} →{' '}
                      <span className="font-semibold text-slate-900">
                        {tx.stok_sesudah}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-xs text-slate-600">
                      {tx.dilakukan_oleh_nama}
                    </td>
                  </tr>
                ))}
                {transactions.length === 0 && !loading && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-6 text-center text-sm text-slate-500"
                    >
                      Belum ada transaksi tercatat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
