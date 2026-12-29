'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Upload,
  Edit3,
  Eye,
  Power,
  AlertTriangle,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import { MasterBarang, StockStatus, UserProfile } from '@/types/warehouse';
import {
  formatDateTimeID,
  getStockStatus,
  permissions,
  STOCK_STATUS_META,
} from '@/lib/rbac';

interface BarangFormState {
  barcode: string;
  kode_barang: string;
  nama_barang: string;
  kategori: string;
  deskripsi: string;
  satuan: string;
  stok_saat_ini: string;
  stok_minimum: string;
  lokasi_rak: string;
}

const EMPTY_FORM: BarangFormState = {
  barcode: '',
  kode_barang: '',
  nama_barang: '',
  kategori: 'Elektronik',
  deskripsi: '',
  satuan: 'pcs',
  stok_saat_ini: '0',
  stok_minimum: '5',
  lokasi_rak: '',
};

export default function BarangClient({
  user,
  mode,
  addBarcode = '',
}: {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
  addBarcode?: string;
}) {
  const [items, setItems] = useState<MasterBarang[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StockStatus>('all');

  const [modalMode, setModalMode] = useState<'add' | 'edit' | 'detail' | null>(
    addBarcode ? 'add' : null
  );
  const [selectedItem, setSelectedItem] = useState<MasterBarang | null>(null);
  const [form, setForm] = useState<BarangFormState>({
    ...EMPTY_FORM,
    barcode: addBarcode,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [csvMsg, setCsvMsg] = useState<string | null>(null);

  const isAdmin = permissions.canManageItems(user.role);

  const fetchItems = useCallback(async () => {
    try {
      const res = await fetch('/api/items');
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setItems(data.items);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const { status: realtimeStatus, retry } = useWarehouseRealtime(
    mode,
    fetchItems
  );

  const categories = useMemo(() => {
    return Array.from(new Set(items.map((i) => i.kategori))).sort();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesSearch =
        !q ||
        item.barcode.toLowerCase().includes(q) ||
        item.nama_barang.toLowerCase().includes(q) ||
        item.kode_barang.toLowerCase().includes(q);
      const matchesKategori =
        kategoriFilter === 'all' || item.kategori === kategoriFilter;
      const st = getStockStatus(item.stok_saat_ini, item.stok_minimum);
      const matchesStatus = statusFilter === 'all' || st === statusFilter;
      return matchesSearch && matchesKategori && matchesStatus;
    });
  }, [items, search, kategoriFilter, statusFilter]);

  function openAddModal() {
    setForm(EMPTY_FORM);
    setSelectedItem(null);
    setFormError(null);
    setModalMode('add');
  }

  function openEditModal(item: MasterBarang) {
    setSelectedItem(item);
    setForm({
      barcode: item.barcode,
      kode_barang: item.kode_barang,
      nama_barang: item.nama_barang,
      kategori: item.kategori,
      deskripsi: item.deskripsi,
      satuan: item.satuan,
      stok_saat_ini: String(item.stok_saat_ini),
      stok_minimum: String(item.stok_minimum),
      lokasi_rak: item.lokasi_rak,
    });
    setFormError(null);
    setModalMode('edit');
  }

  function openDetailModal(item: MasterBarang) {
    setSelectedItem(item);
    setModalMode('detail');
  }

  async function handleSaveForm(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    try {
      if (modalMode === 'add') {
        const res = await fetch('/api/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            stok_saat_ini: Number(form.stok_saat_ini),
            stok_minimum: Number(form.stok_minimum),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || 'Gagal menambah barang.');
          return;
        }
      } else if (modalMode === 'edit' && selectedItem) {
        const res = await fetch(`/api/items/${selectedItem.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            barcode: form.barcode,
            kode_barang: form.kode_barang,
            nama_barang: form.nama_barang,
            kategori: form.kategori,
            deskripsi: form.deskripsi,
            satuan: form.satuan,
            stok_minimum: Number(form.stok_minimum),
            lokasi_rak: form.lokasi_rak,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || 'Gagal memperbarui barang.');
          return;
        }
      }

      setModalMode(null);
      await fetchItems();
    } catch {
      setFormError('Gagal menghubungi server.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(item: MasterBarang) {
    const res = await fetch(`/api/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status_aktif: !item.status_aktif }),
    });
    if (res.ok) {
      await fetchItems();
    }
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvMsg(null);

    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setCsvMsg('File CSV kosong atau tidak memiliki baris data.');
      return;
    }

    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim());
      const obj: Record<string, string | number> = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] ?? '';
      });
      return {
        barcode: String(obj.barcode || ''),
        kode_barang: String(obj.kode_barang || ''),
        nama_barang: String(obj.nama_barang || ''),
        kategori: String(obj.kategori || 'Umum'),
        deskripsi: String(obj.deskripsi || ''),
        satuan: String(obj.satuan || 'pcs'),
        stok_saat_ini: Number(obj.stok_saat_ini || 0),
        stok_minimum: Number(obj.stok_minimum || 5),
        lokasi_rak: String(obj.lokasi_rak || ''),
      };
    });

    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bulk: rows }),
    });
    const data = await res.json();
    if (res.ok) {
      setCsvMsg(
        `Import CSV selesai: ${data.inserted} barang berhasil ditambahkan.${
          data.errors?.length ? ` (${data.errors.length} baris dilewati/gagal)` : ''
        }`
      );
      await fetchItems();
    } else {
      setCsvMsg(data.error || 'Gagal mengimpor CSV.');
    }
    e.target.value = '';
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
            <h1 className="text-2xl font-bold text-slate-900">Data Barang</h1>
            <p className="text-sm text-slate-600 mt-1">
              Master data barang gudang beserta status stok realtime.
            </p>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer">
                <Upload className="w-4 h-4" />
                Import CSV
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
              </label>

              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                Tambah Barang
              </button>
            </div>
          )}
        </div>

        {csvMsg && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 text-sm text-blue-800">
            {csvMsg}
          </div>
        )}

        {/* Filter & Search */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 shadow-xs">
          <div className="sm:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barcode, kode, atau nama barang..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | StockStatus)
            }
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Semua Status Stok</option>
            <option value="aman">Aman</option>
            <option value="menipis">Menipis</option>
            <option value="habis">Habis</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Barcode / Kode</th>
                  <th className="py-3 px-4 font-semibold">Nama Barang</th>
                  <th className="py-3 px-4 font-semibold">Kategori</th>
                  <th className="py-3 px-4 font-semibold">Rak</th>
                  <th className="py-3 px-4 font-semibold text-right">Stok</th>
                  <th className="py-3 px-4 font-semibold">Status Stok</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-slate-500"
                    >
                      Memuat data barang...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 text-center text-slate-500"
                    >
                      Tidak ada barang yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const st = getStockStatus(
                      item.stok_saat_ini,
                      item.stok_minimum
                    );
                    const meta = STOCK_STATUS_META[st];
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/70 ${
                          !item.status_aktif ? 'opacity-60 bg-slate-50' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-mono text-xs">
                          <div className="font-semibold text-slate-900">
                            {item.barcode}
                          </div>
                          <div className="text-slate-500">
                            {item.kode_barang}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">
                            {item.nama_barang}
                          </div>
                          {!item.status_aktif && (
                            <span className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 mt-0.5">
                              Nonaktif
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {item.kategori}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {item.lokasi_rak || '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900">
                          {item.stok_saat_ini}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            {item.satuan}
                          </span>
                          <div className="text-[11px] font-normal text-slate-400">
                            Min: {item.stok_minimum}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`}
                            />
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openDetailModal(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              title="Lihat Detail"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <>
                                <button
                                  onClick={() => openEditModal(item)}
                                  className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                                  title="Edit Barang"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleToggleActive(item)}
                                  className={`p-1.5 rounded-lg ${
                                    item.status_aktif
                                      ? 'text-rose-600 hover:bg-rose-50'
                                      : 'text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                  title={
                                    item.status_aktif
                                      ? 'Nonaktifkan Barang'
                                      : 'Aktifkan Barang'
                                  }
                                >
                                  <Power className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Tambah / Edit */}
      {(modalMode === 'add' || modalMode === 'edit') && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {modalMode === 'add' ? 'Tambah Barang Baru' : 'Edit Data Barang'}
              </h3>
              <button
                onClick={() => setModalMode(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveForm} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Barcode (Unik) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.barcode}
                    onChange={(e) =>
                      setForm({ ...form, barcode: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode Barang *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.kode_barang}
                    onChange={(e) =>
                      setForm({ ...form, kode_barang: e.target.value })
                    }
                    placeholder="Contoh: ELK-004"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Barang *
                </label>
                <input
                  type="text"
                  required
                  value={form.nama_barang}
                  onChange={(e) =>
                    setForm({ ...form, nama_barang: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.kategori}
                    onChange={(e) =>
                      setForm({ ...form, kategori: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Satuan *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.satuan}
                    onChange={(e) =>
                      setForm({ ...form, satuan: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Lokasi Rak
                  </label>
                  <input
                    type="text"
                    value={form.lokasi_rak}
                    onChange={(e) =>
                      setForm({ ...form, lokasi_rak: e.target.value })
                    }
                    placeholder="RAK-A1"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {modalMode === 'add' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Stok Awal *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.stok_saat_ini}
                      onChange={(e) =>
                        setForm({ ...form, stok_saat_ini: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                )}
                <div className={modalMode === 'edit' ? 'col-span-2' : ''}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stok Minimum *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.stok_minimum}
                    onChange={(e) =>
                      setForm({ ...form, stok_minimum: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Deskripsi
                </label>
                <textarea
                  rows={2}
                  value={form.deskripsi}
                  onChange={(e) =>
                    setForm({ ...form, deskripsi: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Barang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail */}
      {modalMode === 'detail' && selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Detail Barang</h3>
              <button
                onClick={() => setModalMode(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Barcode</span>
                <span className="font-mono font-semibold">
                  {selectedItem.barcode}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Kode Barang</span>
                <span className="font-mono">{selectedItem.kode_barang}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Nama</span>
                <span className="font-semibold text-right">
                  {selectedItem.nama_barang}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Kategori</span>
                <span>{selectedItem.kategori}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Stok / Minimum</span>
                <span className="font-semibold">
                  {selectedItem.stok_saat_ini} / {selectedItem.stok_minimum}{' '}
                  {selectedItem.satuan}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Lokasi Rak</span>
                <span>{selectedItem.lokasi_rak || '-'}</span>
              </div>
              <div className="py-1">
                <span className="text-slate-500 block mb-1">Deskripsi</span>
                <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg text-xs">
                  {selectedItem.deskripsi || 'Tidak ada deskripsi.'}
                </p>
              </div>
              <div className="text-[11px] text-slate-400 pt-1">
                Diperbarui: {formatDateTimeID(selectedItem.updated_at)}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
