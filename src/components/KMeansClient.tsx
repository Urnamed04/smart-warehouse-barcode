'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BrainCircuit,
  RefreshCw,
  Info,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import AppShell from '@/components/AppShell';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import {
  ClusterCategory,
  KMeansAnalysisResult,
  UserProfile,
} from '@/types/warehouse';
import { formatDateTimeID } from '@/lib/rbac';

const CLUSTER_BADGE: Record<ClusterCategory, string> = {
  'Pergerakan Tinggi': 'bg-rose-50 text-rose-700 border-rose-200',
  'Pergerakan Sedang': 'bg-amber-50 text-amber-700 border-amber-200',
  'Pergerakan Rendah': 'bg-sky-50 text-sky-700 border-sky-200',
};

const CLUSTER_COLORS: Record<ClusterCategory, string> = {
  'Pergerakan Tinggi': '#e11d48',
  'Pergerakan Sedang': '#d97706',
  'Pergerakan Rendah': '#0284c7',
};

export default function KMeansClient({
  user,
  mode,
}: {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
}) {
  const [period, setPeriod] = useState<30 | 60 | 90>(30);
  const [analysis, setAnalysis] = useState<KMeansAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = useCallback(async (selectedPeriod: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/kmeans?period=${selectedPeriod}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menjalankan analisis K-Means.');
      }
      setAnalysis(data.analysis as KMeansAnalysisResult);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghubungi server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/kmeans?period=${period}`)
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || 'Gagal menjalankan analisis K-Means.');
        }
        setAnalysis(data.analysis as KMeansAnalysisResult);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Gagal menghubungi server.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period]);

  const { status: realtimeStatus, retry } = useWarehouseRealtime(mode, () => {
    // Opsional: user bisa klik jalankan ulang, atau tetap tampilkan status realtime
  });

  const scatterGroups = analysis?.sufficient_data
    ? (['Pergerakan Tinggi', 'Pergerakan Sedang', 'Pergerakan Rendah'] as const).map(
        (label) => ({
          label,
          color: CLUSTER_COLORS[label],
          data: analysis.items
            .filter((i) => i.cluster_label === label)
            .map((i) => ({
              nama: i.nama_barang,
              frekuensi: i.features.frekuensi_keluar,
              total_keluar: i.features.total_keluar,
              perputaran: i.features.kecepatan_perputaran,
            })),
        })
      )
    : [];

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
              <BrainCircuit className="w-6 h-6 text-blue-600" />
              Analisis Pergerakan Stok (K-Means)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Pengelompokan barang menjadi 3 cluster berdasarkan pola transaksi
              keluar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value) as 30 | 60 | 90)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium"
            >
              <option value={30}>Periode 30 Hari</option>
              <option value={60}>Periode 60 Hari</option>
              <option value={90}>Periode 90 Hari</option>
            </select>

            <button
              onClick={() => runAnalysis(period)}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 shadow-xs"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Jalankan Ulang Analisis
            </button>
          </div>
        </div>

        {/* Penjelasan K-Means */}
        <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 text-xs sm:text-sm text-blue-900 flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold">
              Tentang Metode K-Means Clustering
            </div>
            <p className="text-blue-800/90 leading-relaxed">
              Algoritma K-Means mengelompokkan barang ke dalam 3 cluster (
              <strong>Pergerakan Tinggi</strong>,{' '}
              <strong>Pergerakan Sedang</strong>, dan{' '}
              <strong>Pergerakan Rendah</strong>) menggunakan 5 fitur: total
              jumlah barang keluar, frekuensi transaksi keluar, rata-rata jumlah
              keluar, kecepatan perputaran stok, dan sisa stok.{' '}
              <span className="font-semibold">
                Hasil analisis hanya digunakan sebagai rekomendasi dan tidak
                mengubah stok secara otomatis.
              </span>
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading && (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Menghitung cluster K-Means dari data transaksi {period} hari
            terakhir...
          </div>
        )}

        {!loading && analysis && !analysis.sufficient_data && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 flex items-start gap-3 text-amber-900">
            <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-base">
                Analisis K-Means Belum Dapat Dilakukan
              </h3>
              <p className="text-sm mt-1 text-amber-800">{analysis.message}</p>
            </div>
          </div>
        )}

        {!loading && analysis && analysis.sufficient_data && (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {analysis.cluster_summary.map((cs) => (
                <div
                  key={cs.label}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${CLUSTER_BADGE[cs.label]}`}
                    >
                      {cs.label}
                    </span>
                    <span className="text-2xl font-bold text-slate-900">
                      {cs.count}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        barang
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <div className="text-slate-400">Rata2 Keluar</div>
                      <div className="font-semibold text-slate-800">
                        {cs.avg_total_keluar}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Rata2 Frek.</div>
                      <div className="font-semibold text-slate-800">
                        {cs.avg_frekuensi}x
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Perputaran</div>
                      <div className="font-semibold text-slate-800">
                        {cs.avg_perputaran}x
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h2 className="font-bold text-slate-900 text-base">
                  Sebaran Cluster (Frekuensi vs Total Keluar)
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        dataKey="frekuensi"
                        name="Frekuensi Keluar"
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis
                        type="number"
                        dataKey="total_keluar"
                        name="Total Keluar"
                        tick={{ fontSize: 11 }}
                      />
                      <ZAxis range={[70, 220]} />
                      <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      {scatterGroups.map((g) => (
                        <Scatter
                          key={g.label}
                          name={g.label}
                          data={g.data}
                          fill={g.color}
                        />
                      ))}
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <h2 className="font-bold text-slate-900 text-base">
                  Jumlah Barang per Cluster
                </h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analysis.cluster_summary}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Jumlah Barang" radius={[6, 6, 0, 0]}>
                        {analysis.cluster_summary.map((entry) => (
                          <Cell key={entry.label} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Table Results */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-slate-900 text-base">
                  Hasil Pengelompokan &amp; Rekomendasi
                </h2>
                <span className="text-xs text-slate-500">
                  Dianalisis: {formatDateTimeID(analysis.analyzed_at)}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase">
                      <th className="py-3 px-4">Barang</th>
                      <th className="py-3 px-4">Cluster</th>
                      <th className="py-3 px-4 text-right">Total Keluar</th>
                      <th className="py-3 px-4 text-right">Frek.</th>
                      <th className="py-3 px-4 text-right">Perputaran</th>
                      <th className="py-3 px-4 text-right">Sisa Stok</th>
                      <th className="py-3 px-4">Karakteristik &amp; Rekomendasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analysis.items.map((item) => (
                      <tr key={item.barang_id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {item.nama_barang}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.kategori} • {item.kode_barang}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold border ${CLUSTER_BADGE[item.cluster_label]}`}
                          >
                            {item.cluster_label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold">
                          {item.features.total_keluar} {item.satuan}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {item.features.frekuensi_keluar}x
                        </td>
                        <td className="py-3 px-4 text-right">
                          {item.features.kecepatan_perputaran}x
                        </td>
                        <td className="py-3 px-4 text-right">
                          {item.features.sisa_stok} {item.satuan}
                        </td>
                        <td className="py-3 px-4 text-xs space-y-1 max-w-sm">
                          <div className="text-slate-600">{item.alasan}</div>
                          <div className="font-semibold text-slate-900">
                            Rekomendasi: {item.rekomendasi}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
