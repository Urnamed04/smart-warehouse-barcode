'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Package,
  RefreshCw,
} from 'lucide-react';
import BarcodeScanner from '@/components/BarcodeScanner';
import { MasterBarang, TransactionType } from '@/types/warehouse';
import { getStockStatus, STOCK_STATUS_META } from '@/lib/rbac';

interface StockTransactionFormProps {
  type: TransactionType;
  initialBarcode?: string;
}

export default function StockTransactionForm({
  type,
  initialBarcode = '',
}: StockTransactionFormProps) {
  const [selectedItem, setSelectedItem] = useState<MasterBarang | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [jumlah, setJumlah] = useState<string>('1');
  const [tujuanAtauSumber, setTujuanAtauSumber] = useState('');
  const [catatan, setCatatan] = useState('');

  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  const isMasuk = type === 'masuk';

  const lookupBarcode = useCallback(async (barcode: string) => {
    setLookupLoading(true);
    setLookupError(null);
    setSubmitSuccess(null);
    setSubmitError(null);

    try {
      const res = await fetch(
        `/api/items?barcode=${encodeURIComponent(barcode.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mencari barang.');
      }
      if (!data.item) {
        setSelectedItem(null);
        setLookupError(
          `Barcode "${barcode}" belum terdaftar di Master Barang.`
        );
        return;
      }
      setSelectedItem(data.item as MasterBarang);
    } catch (err) {
      setSelectedItem(null);
      setLookupError(
        err instanceof Error ? err.message : 'Gagal menghubungi server.'
      );
    } finally {
      setLookupLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialBarcode) return;
    let active = true;
    fetch(`/api/items?barcode=${encodeURIComponent(initialBarcode.trim())}`)
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) throw new Error(data.error || 'Gagal mencari barang.');
        if (!data.item) {
          setSelectedItem(null);
          setLookupError(
            `Barcode "${initialBarcode}" belum terdaftar di Master Barang.`
          );
        } else {
          setSelectedItem(data.item as MasterBarang);
        }
      })
      .catch((err) => {
        if (!active) return;
        setSelectedItem(null);
        setLookupError(
          err instanceof Error ? err.message : 'Gagal menghubungi server.'
        );
      });
    return () => {
      active = false;
    };
  }, [initialBarcode]);

  const parsedJumlah = Number(jumlah);
  const isInvalidQty =
    !Number.isInteger(parsedJumlah) || parsedJumlah <= 0;
  const isInsufficientStock =
    !isMasuk &&
    selectedItem !== null &&
    !isInvalidQty &&
    parsedJumlah > selectedItem.stok_saat_ini;

  function handlePreSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!selectedItem) {
      setSubmitError('Scan atau pilih barang terlebih dahulu.');
      return;
    }
    if (!selectedItem.status_aktif) {
      setSubmitError(
        'Barang ini berstatus nonaktif dan tidak dapat ditransaksikan.'
      );
      return;
    }
    if (isInvalidQty) {
      setSubmitError('Jumlah harus bilangan bulat lebih besar dari 0.');
      return;
    }
    if (isInsufficientStock) {
      setSubmitError(
        `Stok tidak mencukupi! Stok saat ini ${selectedItem.stok_saat_ini} ${selectedItem.satuan}, diminta keluar ${parsedJumlah} ${selectedItem.satuan}.`
      );
      return;
    }
    if (!tujuanAtauSumber.trim()) {
      setSubmitError(
        isMasuk ? 'Sumber barang wajib diisi.' : 'Tujuan barang wajib diisi.'
      );
      return;
    }

    setShowConfirm(true);
  }

  async function handleConfirmSubmit() {
    if (!selectedItem) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          barcode: selectedItem.barcode,
          tipe_transaksi: type,
          jumlah: parsedJumlah,
          tujuan_atau_sumber: tujuanAtauSumber.trim(),
          catatan: catatan.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan transaksi.');
      }

      const newStock =
        type === 'masuk'
          ? selectedItem.stok_saat_ini + parsedJumlah
          : selectedItem.stok_saat_ini - parsedJumlah;

      setSelectedItem({
        ...selectedItem,
        stok_saat_ini: newStock,
      });

      setShowConfirm(false);
      setSubmitSuccess(
        `Transaksi ${isMasuk ? 'Barang Masuk' : 'Barang Keluar'} berhasil dicatat! Stok "${selectedItem.nama_barang}" sekarang: ${newStock} ${selectedItem.satuan}.`
      );
      setJumlah('1');
      setTujuanAtauSumber('');
      setCatatan('');
    } catch (err) {
      setShowConfirm(false);
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Koneksi terputus. Data form Anda tetap aman, silakan coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const stockStatus = selectedItem
    ? getStockStatus(selectedItem.stok_saat_ini, selectedItem.stok_minimum)
    : null;

  return (
    <div className="space-y-6">
      <BarcodeScanner
        onDetected={lookupBarcode}
        initialBarcode={initialBarcode}
        label={
          isMasuk
            ? '1. Scan Barcode Barang Masuk'
            : '1. Scan Barcode Barang Keluar'
        }
      />

      {lookupLoading && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 text-sm text-slate-600 flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
          Mencari data barang...
        </div>
      )}

      {lookupError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Barang Tidak Ditemukan</div>
            <div className="mt-0.5">{lookupError}</div>
          </div>
        </div>
      )}

      {submitSuccess && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Transaksi Tersimpan</div>
            <div className="mt-0.5">{submitSuccess}</div>
          </div>
        </div>
      )}

      {selectedItem && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Detail Barang */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs h-fit">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5 text-slate-700" />
                </div>
                <div>
                  <div className="text-xs font-mono text-slate-500">
                    {selectedItem.kode_barang} • {selectedItem.barcode}
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {selectedItem.nama_barang}
                  </h3>
                </div>
              </div>
            </div>

            {stockStatus && (
              <div className="flex items-center justify-between bg-slate-50 rounded-lg p-3 border border-slate-200">
                <div>
                  <div className="text-xs text-slate-500">Stok Saat Ini</div>
                  <div className="text-2xl font-bold text-slate-900">
                    {selectedItem.stok_saat_ini}{' '}
                    <span className="text-sm font-medium text-slate-500">
                      {selectedItem.satuan}
                    </span>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${STOCK_STATUS_META[stockStatus].badgeClass}`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${STOCK_STATUS_META[stockStatus].dotClass}`}
                  />
                  {STOCK_STATUS_META[stockStatus].label}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-lg">
                <div className="text-slate-500">Kategori</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {selectedItem.kategori}
                </div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg">
                <div className="text-slate-500">Lokasi Rak</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {selectedItem.lokasi_rak || '-'}
                </div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg">
                <div className="text-slate-500">Stok Minimum</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {selectedItem.stok_minimum} {selectedItem.satuan}
                </div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-lg">
                <div className="text-slate-500">Status Barang</div>
                <div className="font-semibold text-slate-800 mt-0.5">
                  {selectedItem.status_aktif ? 'Aktif' : 'Nonaktif'}
                </div>
              </div>
            </div>
          </div>

          {/* Form Transaksi */}
          <form
            onSubmit={handlePreSubmit}
            className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs"
          >
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              {isMasuk ? (
                <ArrowDownToLine className="w-5 h-5 text-emerald-600" />
              ) : (
                <ArrowUpFromLine className="w-5 h-5 text-rose-600" />
              )}
              2. Detail Transaksi {isMasuk ? 'Barang Masuk' : 'Barang Keluar'}
            </h3>

            {submitError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Jumlah ({selectedItem.satuan}) *
              </label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {isInsufficientStock && (
                <p className="text-xs text-rose-600 font-medium mt-1">
                  Jumlah keluar melebihi stok tersedia (
                  {selectedItem.stok_saat_ini} {selectedItem.satuan}). Transaksi
                  akan ditolak.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {isMasuk ? 'Sumber Barang / Supplier *' : 'Tujuan Barang / Divisi *'}
              </label>
              <input
                type="text"
                required
                value={tujuanAtauSumber}
                onChange={(e) => setTujuanAtauSumber(e.target.value)}
                placeholder={
                  isMasuk
                    ? 'Contoh: PT Supplier Jaya / Retur Cabang'
                    : 'Contoh: Divisi Packing / Pengiriman Cabang Bandung'
                }
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Catatan (Opsional)
              </label>
              <textarea
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Nomor surat jalan, batch, atau keterangan tambahan..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isInsufficientStock || !selectedItem.status_aktif}
                className={`w-full py-3 px-4 rounded-xl text-white font-semibold text-sm transition-colors shadow-xs disabled:opacity-50 disabled:cursor-not-allowed ${
                  isMasuk
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                Lanjutkan ke Konfirmasi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Sebelum Menyimpan */}
      {showConfirm && selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Konfirmasi Transaksi {isMasuk ? 'Masuk' : 'Keluar'}
            </h3>
            <p className="text-sm text-slate-600">
              Pastikan data berikut sudah benar sebelum disimpan ke database:
            </p>
            <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Barang</span>
                <span className="font-semibold text-slate-900 text-right">
                  {selectedItem.nama_barang}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tipe</span>
                <span
                  className={`font-bold ${
                    isMasuk ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {isMasuk ? 'BARANG MASUK (+)' : 'BARANG KELUAR (-)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jumlah</span>
                <span className="font-bold text-slate-900">
                  {parsedJumlah} {selectedItem.satuan}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Perubahan Stok</span>
                <span className="font-semibold text-slate-900">
                  {selectedItem.stok_saat_ini} →{' '}
                  {isMasuk
                    ? selectedItem.stok_saat_ini + parsedJumlah
                    : selectedItem.stok_saat_ini - parsedJumlah}{' '}
                  {selectedItem.satuan}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  {isMasuk ? 'Sumber' : 'Tujuan'}
                </span>
                <span className="font-medium text-slate-900 text-right">
                  {tujuanAtauSumber}
                </span>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                disabled={submitting}
                className="flex-1 py-2.5 px-4 rounded-lg border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                disabled={submitting}
                className={`flex-1 py-2.5 px-4 rounded-lg text-white font-semibold text-sm ${
                  isMasuk
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {submitting ? 'Menyimpan...' : 'Ya, Simpan Transaksi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
