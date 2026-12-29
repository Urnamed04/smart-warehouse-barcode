export type UserRole = 'admin' | 'kepala_departemen' | 'petugas_gudang';

export type StockStatus = 'aman' | 'menipis' | 'habis';

export type TransactionType = 'masuk' | 'keluar';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface MasterBarang {
  id: string;
  barcode: string;
  kode_barang: string;
  nama_barang: string;
  kategori: string;
  deskripsi: string;
  satuan: string;
  stok_saat_ini: number;
  stok_minimum: number;
  lokasi_rak: string;
  status_aktif: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface TransaksiStok {
  id: string;
  barcode: string;
  barang_id: string;
  tipe_transaksi: TransactionType;
  jumlah: number;
  stok_sebelum: number;
  stok_sesudah: number;
  tujuan_atau_sumber: string;
  catatan: string;
  dilakukan_oleh: string;
  dilakukan_oleh_nama: string;
  is_demo: boolean;
  created_at: string;
  // Joined display fields
  nama_barang?: string;
  kode_barang?: string;
  satuan?: string;
}

export type ClusterCategory =
  | 'Pergerakan Tinggi'
  | 'Pergerakan Sedang'
  | 'Pergerakan Rendah';

export interface KMeansFeatureVector {
  total_keluar: number;
  frekuensi_keluar: number;
  rata_rata_keluar: number;
  kecepatan_perputaran: number;
  sisa_stok: number;
}

export interface KMeansItemResult {
  barang_id: string;
  barcode: string;
  kode_barang: string;
  nama_barang: string;
  kategori: string;
  satuan: string;
  cluster_index: number;
  cluster_label: ClusterCategory;
  features: KMeansFeatureVector;
  alasan: string;
  rekomendasi: string;
}

export interface KMeansAnalysisResult {
  sufficient_data: boolean;
  message: string;
  period_days: number;
  analyzed_at: string;
  total_items_analyzed: number;
  total_outbound_transactions: number;
  cluster_summary: {
    label: ClusterCategory;
    count: number;
    avg_total_keluar: number;
    avg_frekuensi: number;
    avg_perputaran: number;
    color: string;
  }[];
  items: KMeansItemResult[];
}
