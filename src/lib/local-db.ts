import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { EventEmitter } from 'events';
import {
  MasterBarang,
  TransaksiStok,
  TransactionType,
  UserProfile,
  UserRole,
} from '@/types/warehouse';

interface LocalUserRecord extends UserProfile {
  password_hash: string;
}

interface LocalDatabase {
  users: LocalUserRecord[];
  items: MasterBarang[];
  transactions: TransaksiStok[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'smart-warehouse-barcode')
  : path.join(process.cwd(), '.local-data');
const DB_FILE = path.join(DATA_DIR, 'warehouse.json');

// Global EventEmitter untuk SSE Realtime & in-memory cache
const globalForRealtime = globalThis as unknown as {
  __swbRealtimeBus?: EventEmitter;
  __swbLock?: Promise<void>;
  __swbMemoryDb?: LocalDatabase;
};

export const realtimeBus =
  globalForRealtime.__swbRealtimeBus ?? new EventEmitter();
realtimeBus.setMaxListeners(100);
globalForRealtime.__swbRealtimeBus = realtimeBus;

let mutexChain: Promise<void> = globalForRealtime.__swbLock ?? Promise.resolve();

async function withLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const prev = mutexChain;
  let release!: () => void;
  mutexChain = new Promise<void>((res) => {
    release = res;
  });
  globalForRealtime.__swbLock = mutexChain;
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function daysAgoIso(days: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

function buildDemoSeed(): LocalDatabase {
  const now = new Date().toISOString();
  const adminId = 'demo-user-admin-001';
  const kadepId = 'demo-user-kadep-002';
  const petugasId = 'demo-user-petugas-003';
  const petugas2Id = 'demo-user-petugas-004';

  const users: LocalUserRecord[] = [
    {
      id: adminId,
      email: 'admin@gudang.demo',
      full_name: 'Budi Santoso (Admin Demo)',
      role: 'admin',
      is_active: true,
      is_demo: true,
      password_hash: hashPassword('Admin123!'),
      created_at: daysAgoIso(60),
      updated_at: now,
    },
    {
      id: kadepId,
      email: 'kadep@gudang.demo',
      full_name: 'Siti Rahayu (Kepala Dept Demo)',
      role: 'kepala_departemen',
      is_active: true,
      is_demo: true,
      password_hash: hashPassword('Kadep123!'),
      created_at: daysAgoIso(60),
      updated_at: now,
    },
    {
      id: petugasId,
      email: 'petugas@gudang.demo',
      full_name: 'Andi Wijaya (Petugas Demo)',
      role: 'petugas_gudang',
      is_active: true,
      is_demo: true,
      password_hash: hashPassword('Petugas123!'),
      created_at: daysAgoIso(60),
      updated_at: now,
    },
    {
      id: petugas2Id,
      email: 'petugas2@gudang.demo',
      full_name: 'Rina Marlina (Petugas Shift 2)',
      role: 'petugas_gudang',
      is_active: true,
      is_demo: true,
      password_hash: hashPassword('Petugas123!'),
      created_at: daysAgoIso(45),
      updated_at: now,
    },
  ];

  const items: MasterBarang[] = [
    {
      id: 'item-001',
      barcode: '8991001000011',
      kode_barang: 'ELK-001',
      nama_barang: '[DEMO] Scanner Barcode Wireless 2D',
      kategori: 'Elektronik',
      deskripsi: 'Scanner barcode bluetooth & USB untuk operasional gudang',
      satuan: 'unit',
      stok_saat_ini: 24,
      stok_minimum: 5,
      lokasi_rak: 'RAK-A1',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(2),
    },
    {
      id: 'item-002',
      barcode: '8991001000028',
      kode_barang: 'ELK-002',
      nama_barang: '[DEMO] Printer Label Thermal 80mm',
      kategori: 'Elektronik',
      deskripsi: 'Printer label stiker barcode thermal USB/LAN',
      satuan: 'unit',
      stok_saat_ini: 4,
      stok_minimum: 5,
      lokasi_rak: 'RAK-A1',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(1),
    },
    {
      id: 'item-003',
      barcode: '8991001000035',
      kode_barang: 'ELK-003',
      nama_barang: '[DEMO] Timbangan Digital Gudang 100kg',
      kategori: 'Elektronik',
      deskripsi: 'Timbangan platform stainless steel kapasitas 100kg',
      satuan: 'unit',
      stok_saat_ini: 0,
      stok_minimum: 3,
      lokasi_rak: 'RAK-A2',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(3),
    },
    {
      id: 'item-004',
      barcode: '8991002000018',
      kode_barang: 'KMS-001',
      nama_barang: '[DEMO] Kardus Packing 40x30x30cm',
      kategori: 'Kemasan',
      deskripsi: 'Kardus double wall tebal untuk pengiriman reguler',
      satuan: 'pcs',
      stok_saat_ini: 320,
      stok_minimum: 100,
      lokasi_rak: 'RAK-B1',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(0),
    },
    {
      id: 'item-005',
      barcode: '8991002000025',
      kode_barang: 'KMS-002',
      nama_barang: '[DEMO] Lakban Bening 48mm x 90y',
      kategori: 'Kemasan',
      deskripsi: 'Lakban perekat kuat standar ekspedisi',
      satuan: 'roll',
      stok_saat_ini: 45,
      stok_minimum: 50,
      lokasi_rak: 'RAK-B2',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(0),
    },
    {
      id: 'item-006',
      barcode: '8991002000032',
      kode_barang: 'KMS-003',
      nama_barang: '[DEMO] Bubble Wrap 125cm x 50m',
      kategori: 'Kemasan',
      deskripsi: 'Plastik pelindung barang pecah belah',
      satuan: 'roll',
      stok_saat_ini: 18,
      stok_minimum: 10,
      lokasi_rak: 'RAK-B3',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(1),
    },
    {
      id: 'item-007',
      barcode: '8991002000049',
      kode_barang: 'KMS-004',
      nama_barang: '[DEMO] Stiker Label Thermal 100x150mm',
      kategori: 'Kemasan',
      deskripsi: 'Roll isi 500 lembar label resi pengiriman',
      satuan: 'roll',
      stok_saat_ini: 85,
      stok_minimum: 20,
      lokasi_rak: 'RAK-B2',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(0),
    },
    {
      id: 'item-008',
      barcode: '8991003000015',
      kode_barang: 'ATK-001',
      nama_barang: '[DEMO] Spidol Permanen Hitam',
      kategori: 'Alat Tulis',
      deskripsi: 'Spidol untuk penandaan kardus dan rak',
      satuan: 'pcs',
      stok_saat_ini: 60,
      stok_minimum: 20,
      lokasi_rak: 'RAK-C1',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(5),
    },
    {
      id: 'item-009',
      barcode: '8991003000022',
      kode_barang: 'ATK-002',
      nama_barang: '[DEMO] Kertas A4 80gsm (Rim)',
      kategori: 'Alat Tulis',
      deskripsi: 'Kertas cetak surat jalan dan dokumen gudang',
      satuan: 'rim',
      stok_saat_ini: 14,
      stok_minimum: 15,
      lokasi_rak: 'RAK-C2',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(2),
    },
    {
      id: 'item-010',
      barcode: '8991004000012',
      kode_barang: 'SFT-001',
      nama_barang: '[DEMO] Helm Proyek Safety Kuning',
      kategori: 'Perlengkapan Safety',
      deskripsi: 'Helm pelindung kepala standar SNI area gudang',
      satuan: 'pcs',
      stok_saat_ini: 30,
      stok_minimum: 10,
      lokasi_rak: 'RAK-D1',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(7),
    },
    {
      id: 'item-011',
      barcode: '8991004000029',
      kode_barang: 'SFT-002',
      nama_barang: '[DEMO] Sarung Tangan Kerja Katun',
      kategori: 'Perlengkapan Safety',
      deskripsi: 'Sarung tangan pelindung angkat barang',
      satuan: 'pasang',
      stok_saat_ini: 120,
      stok_minimum: 30,
      lokasi_rak: 'RAK-D2',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(1),
    },
    {
      id: 'item-012',
      barcode: '8991004000036',
      kode_barang: 'SFT-003',
      nama_barang: '[DEMO] Rompi Safety High Visibility',
      kategori: 'Perlengkapan Safety',
      deskripsi: 'Rompi reflektor petugas forklift & bongkar muat',
      satuan: 'pcs',
      stok_saat_ini: 8,
      stok_minimum: 10,
      lokasi_rak: 'RAK-D1',
      status_aktif: true,
      is_demo: true,
      created_at: daysAgoIso(45),
      updated_at: daysAgoIso(4),
    },
  ];

  // Transaksi demo realistis agar grafik, histori, dan K-Means langsung punya pola pergerakan
  const transactions: TransaksiStok[] = [
    // Kardus Packing (High movement)
    {
      id: 'tx-demo-001',
      barcode: '8991002000018',
      barang_id: 'item-004',
      tipe_transaksi: 'masuk',
      jumlah: 500,
      stok_sebelum: 100,
      stok_sesudah: 600,
      tujuan_atau_sumber: 'PT Karton Nusantara',
      catatan: '[DEMO] Restock bulanan kardus',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(25, 9),
    },
    {
      id: 'tx-demo-002',
      barcode: '8991002000018',
      barang_id: 'item-004',
      tipe_transaksi: 'keluar',
      jumlah: 90,
      stok_sebelum: 600,
      stok_sesudah: 510,
      tujuan_atau_sumber: 'Divisi Packing & Ekspedisi',
      catatan: '[DEMO] Pengiriman batch minggu 1',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(20, 14),
    },
    {
      id: 'tx-demo-003',
      barcode: '8991002000018',
      barang_id: 'item-004',
      tipe_transaksi: 'keluar',
      jumlah: 85,
      stok_sebelum: 510,
      stok_sesudah: 425,
      tujuan_atau_sumber: 'Divisi Packing & Ekspedisi',
      catatan: '[DEMO] Pengiriman batch minggu 2',
      dilakukan_oleh: petugas2Id,
      dilakukan_oleh_nama: 'Rina Marlina (Petugas Shift 2)',
      is_demo: true,
      created_at: daysAgoIso(12, 11),
    },
    {
      id: 'tx-demo-004',
      barcode: '8991002000018',
      barang_id: 'item-004',
      tipe_transaksi: 'keluar',
      jumlah: 65,
      stok_sebelum: 425,
      stok_sesudah: 360,
      tujuan_atau_sumber: 'Cabang Surabaya',
      catatan: '[DEMO] Pengiriman stok cabang',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(4, 15),
    },
    {
      id: 'tx-demo-005',
      barcode: '8991002000018',
      barang_id: 'item-004',
      tipe_transaksi: 'keluar',
      jumlah: 40,
      stok_sebelum: 360,
      stok_sesudah: 320,
      tujuan_atau_sumber: 'Divisi Packing Hari Ini',
      catatan: '[DEMO] Kebutuhan packing harian',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(0, 8),
    },
    // Lakban Bening (High movement)
    {
      id: 'tx-demo-006',
      barcode: '8991002000025',
      barang_id: 'item-005',
      tipe_transaksi: 'masuk',
      jumlah: 100,
      stok_sebelum: 45,
      stok_sesudah: 145,
      tujuan_atau_sumber: 'CV Perekat Jaya',
      catatan: '[DEMO] Pengadaan lakban',
      dilakukan_oleh: adminId,
      dilakukan_oleh_nama: 'Budi Santoso (Admin Demo)',
      is_demo: true,
      created_at: daysAgoIso(22, 10),
    },
    {
      id: 'tx-demo-007',
      barcode: '8991002000025',
      barang_id: 'item-005',
      tipe_transaksi: 'keluar',
      jumlah: 40,
      stok_sebelum: 145,
      stok_sesudah: 105,
      tujuan_atau_sumber: 'Line Packing A',
      catatan: '[DEMO] Pemakaian rutin',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(14, 13),
    },
    {
      id: 'tx-demo-008',
      barcode: '8991002000025',
      barang_id: 'item-005',
      tipe_transaksi: 'keluar',
      jumlah: 35,
      stok_sebelum: 105,
      stok_sesudah: 70,
      tujuan_atau_sumber: 'Line Packing B',
      catatan: '[DEMO] Pemakaian rutin',
      dilakukan_oleh: petugas2Id,
      dilakukan_oleh_nama: 'Rina Marlina (Petugas Shift 2)',
      is_demo: true,
      created_at: daysAgoIso(6, 16),
    },
    {
      id: 'tx-demo-009',
      barcode: '8991002000025',
      barang_id: 'item-005',
      tipe_transaksi: 'keluar',
      jumlah: 25,
      stok_sebelum: 70,
      stok_sesudah: 45,
      tujuan_atau_sumber: 'Line Packing A',
      catatan: '[DEMO] Pengambilan pagi',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(0, 9),
    },
    // Stiker Label Thermal (High movement)
    {
      id: 'tx-demo-010',
      barcode: '8991002000049',
      barang_id: 'item-007',
      tipe_transaksi: 'masuk',
      jumlah: 120,
      stok_sebelum: 25,
      stok_sesudah: 145,
      tujuan_atau_sumber: 'PT Label Indonesia',
      catatan: '[DEMO] Pembelian stiker resi',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(18, 11),
    },
    {
      id: 'tx-demo-011',
      barcode: '8991002000049',
      barang_id: 'item-007',
      tipe_transaksi: 'keluar',
      jumlah: 35,
      stok_sebelum: 145,
      stok_sesudah: 110,
      tujuan_atau_sumber: 'Meja Cetak Resi 1',
      catatan: '[DEMO] Cetak resi marketplace',
      dilakukan_oleh: petugas2Id,
      dilakukan_oleh_nama: 'Rina Marlina (Petugas Shift 2)',
      is_demo: true,
      created_at: daysAgoIso(8, 10),
    },
    {
      id: 'tx-demo-012',
      barcode: '8991002000049',
      barang_id: 'item-007',
      tipe_transaksi: 'keluar',
      jumlah: 25,
      stok_sebelum: 110,
      stok_sesudah: 85,
      tujuan_atau_sumber: 'Meja Cetak Resi 2',
      catatan: '[DEMO] Cetak resi harian',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(0, 10),
    },
    // Sarung Tangan (Medium movement)
    {
      id: 'tx-demo-013',
      barcode: '8991004000029',
      barang_id: 'item-011',
      tipe_transaksi: 'keluar',
      jumlah: 20,
      stok_sebelum: 155,
      stok_sesudah: 135,
      tujuan_atau_sumber: 'Tim Bongkar Muat',
      catatan: '[DEMO] Penggantian APD bulanan',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(15, 9),
    },
    {
      id: 'tx-demo-014',
      barcode: '8991004000029',
      barang_id: 'item-011',
      tipe_transaksi: 'keluar',
      jumlah: 15,
      stok_sebelum: 135,
      stok_sesudah: 120,
      tujuan_atau_sumber: 'Tim Forklift',
      catatan: '[DEMO] APD shift malam',
      dilakukan_oleh: petugas2Id,
      dilakukan_oleh_nama: 'Rina Marlina (Petugas Shift 2)',
      is_demo: true,
      created_at: daysAgoIso(1, 16),
    },
    // Bubble Wrap (Medium movement)
    {
      id: 'tx-demo-015',
      barcode: '8991002000032',
      barang_id: 'item-006',
      tipe_transaksi: 'keluar',
      jumlah: 12,
      stok_sebelum: 36,
      stok_sesudah: 24,
      tujuan_atau_sumber: 'Packing Barang Pecah Belah',
      catatan: '[DEMO] Pengiriman elektronik',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(10, 14),
    },
    {
      id: 'tx-demo-016',
      barcode: '8991002000032',
      barang_id: 'item-006',
      tipe_transaksi: 'keluar',
      jumlah: 6,
      stok_sebelum: 24,
      stok_sesudah: 18,
      tujuan_atau_sumber: 'Packing Barang Pecah Belah',
      catatan: '[DEMO] Pengiriman reguler',
      dilakukan_oleh: petugas2Id,
      dilakukan_oleh_nama: 'Rina Marlina (Petugas Shift 2)',
      is_demo: true,
      created_at: daysAgoIso(1, 11),
    },
    // Kertas A4 (Medium movement)
    {
      id: 'tx-demo-017',
      barcode: '8991003000022',
      barang_id: 'item-009',
      tipe_transaksi: 'keluar',
      jumlah: 8,
      stok_sebelum: 22,
      stok_sesudah: 14,
      tujuan_atau_sumber: 'Admin Surat Jalan',
      catatan: '[DEMO] Cetak dokumen pengiriman',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(2, 13),
    },
    // Printer Thermal (Low movement)
    {
      id: 'tx-demo-018',
      barcode: '8991001000028',
      barang_id: 'item-002',
      tipe_transaksi: 'keluar',
      jumlah: 2,
      stok_sebelum: 6,
      stok_sesudah: 4,
      tujuan_atau_sumber: 'Meja Packing Baru',
      catatan: '[DEMO] Penambahan unit workstation',
      dilakukan_oleh: adminId,
      dilakukan_oleh_nama: 'Budi Santoso (Admin Demo)',
      is_demo: true,
      created_at: daysAgoIso(1, 15),
    },
    // Timbangan Digital (Low movement, habis)
    {
      id: 'tx-demo-019',
      barcode: '8991001000035',
      barang_id: 'item-003',
      tipe_transaksi: 'keluar',
      jumlah: 2,
      stok_sebelum: 2,
      stok_sesudah: 0,
      tujuan_atau_sumber: 'Area Penerimaan Barang',
      catatan: '[DEMO] Unit terakhir terpasang',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(3, 10),
    },
    // Spidol Permanen (Low movement)
    {
      id: 'tx-demo-020',
      barcode: '8991003000015',
      barang_id: 'item-008',
      tipe_transaksi: 'keluar',
      jumlah: 10,
      stok_sebelum: 70,
      stok_sesudah: 60,
      tujuan_atau_sumber: 'Tim Stok Opname',
      catatan: '[DEMO] Penandaan rak baru',
      dilakukan_oleh: petugasId,
      dilakukan_oleh_nama: 'Andi Wijaya (Petugas Demo)',
      is_demo: true,
      created_at: daysAgoIso(5, 11),
    },
    // Scanner Barcode (Low movement)
    {
      id: 'tx-demo-021',
      barcode: '8991001000011',
      barang_id: 'item-001',
      tipe_transaksi: 'masuk',
      jumlah: 10,
      stok_sebelum: 14,
      stok_sesudah: 24,
      tujuan_atau_sumber: 'PT Tekno Solusi',
      catatan: '[DEMO] Pengadaan scanner cadangan',
      dilakukan_oleh: adminId,
      dilakukan_oleh_nama: 'Budi Santoso (Admin Demo)',
      is_demo: true,
      created_at: daysAgoIso(2, 9),
    },
  ];

  return { users, items, transactions };
}

function readDbSync(): LocalDatabase {
  if (globalForRealtime.__swbMemoryDb) {
    return globalForRealtime.__swbMemoryDb;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const seed = buildDemoSeed();
      fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
      globalForRealtime.__swbMemoryDb = seed;
      return seed;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as LocalDatabase;
    globalForRealtime.__swbMemoryDb = parsed;
    return parsed;
  } catch {
    const seed = buildDemoSeed();
    globalForRealtime.__swbMemoryDb = seed;
    return seed;
  }
}

function writeDbSync(db: LocalDatabase) {
  globalForRealtime.__swbMemoryDb = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // Tetap tersimpan di memory jika filesystem read-only
  }
}

function sanitizeUser(u: LocalUserRecord): UserProfile {
  const { password_hash: _ignored, ...rest } = u;
  void _ignored;
  return rest;
}

export async function localAuthenticate(
  email: string,
  password: string
): Promise<UserProfile | null> {
  const db = readDbSync();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!user) return null;
  if (!verifyPassword(password, user.password_hash)) return null;
  return sanitizeUser(user);
}

export async function localGetUserById(id: string): Promise<UserProfile | null> {
  const db = readDbSync();
  const user = db.users.find((u) => u.id === id);
  return user ? sanitizeUser(user) : null;
}

export async function localListUsers(): Promise<UserProfile[]> {
  const db = readDbSync();
  return db.users.map(sanitizeUser);
}

export async function localUpdateUser(
  userId: string,
  updates: { role?: UserRole; is_active?: boolean; full_name?: string }
): Promise<UserProfile> {
  return withLock(() => {
    const db = readDbSync();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error('Pengguna tidak ditemukan.');
    db.users[idx] = {
      ...db.users[idx],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    writeDbSync(db);
    return sanitizeUser(db.users[idx]);
  });
}

export async function localListItems(): Promise<MasterBarang[]> {
  const db = readDbSync();
  return [...db.items].sort((a, b) =>
    a.nama_barang.localeCompare(b.nama_barang, 'id')
  );
}

export async function localFindItemByBarcode(
  barcode: string
): Promise<MasterBarang | null> {
  const db = readDbSync();
  return (
    db.items.find((i) => i.barcode.trim() === barcode.trim()) ?? null
  );
}

export async function localCreateItem(
  input: Omit<
    MasterBarang,
    'id' | 'created_at' | 'updated_at' | 'is_demo'
  >
): Promise<MasterBarang> {
  return withLock(() => {
    const db = readDbSync();
    const cleanBarcode = input.barcode.trim();
    const cleanKode = input.kode_barang.trim();

    if (db.items.some((i) => i.barcode === cleanBarcode)) {
      throw new Error(`Barcode "${cleanBarcode}" sudah digunakan oleh barang lain.`);
    }
    if (db.items.some((i) => i.kode_barang === cleanKode)) {
      throw new Error(`Kode barang "${cleanKode}" sudah digunakan.`);
    }
    if (input.stok_saat_ini < 0 || input.stok_minimum < 0) {
      throw new Error('Stok awal dan stok minimum tidak boleh bernilai negatif.');
    }

    const now = new Date().toISOString();
    const newItem: MasterBarang = {
      ...input,
      id: `item-${crypto.randomUUID().slice(0, 8)}`,
      barcode: cleanBarcode,
      kode_barang: cleanKode,
      is_demo: false,
      created_at: now,
      updated_at: now,
    };
    db.items.push(newItem);
    writeDbSync(db);
    realtimeBus.emit('warehouse_update', {
      table: 'master_barang',
      event: 'INSERT',
      id: newItem.id,
      timestamp: now,
    });
    return newItem;
  });
}

export async function localUpdateItem(
  id: string,
  updates: Partial<
    Pick<
      MasterBarang,
      | 'barcode'
      | 'kode_barang'
      | 'nama_barang'
      | 'kategori'
      | 'deskripsi'
      | 'satuan'
      | 'stok_minimum'
      | 'lokasi_rak'
      | 'status_aktif'
    >
  >
): Promise<MasterBarang> {
  return withLock(() => {
    const db = readDbSync();
    const idx = db.items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Barang tidak ditemukan.');

    if (
      updates.barcode &&
      db.items.some(
        (i) => i.id !== id && i.barcode === updates.barcode!.trim()
      )
    ) {
      throw new Error(`Barcode "${updates.barcode}" sudah digunakan oleh barang lain.`);
    }
    if (
      updates.kode_barang &&
      db.items.some(
        (i) => i.id !== id && i.kode_barang === updates.kode_barang!.trim()
      )
    ) {
      throw new Error(`Kode barang "${updates.kode_barang}" sudah digunakan.`);
    }

    const now = new Date().toISOString();
    db.items[idx] = {
      ...db.items[idx],
      ...updates,
      barcode: updates.barcode ? updates.barcode.trim() : db.items[idx].barcode,
      kode_barang: updates.kode_barang
        ? updates.kode_barang.trim()
        : db.items[idx].kode_barang,
      updated_at: now,
    };
    writeDbSync(db);
    realtimeBus.emit('warehouse_update', {
      table: 'master_barang',
      event: 'UPDATE',
      id,
      timestamp: now,
    });
    return db.items[idx];
  });
}

export async function localProcessTransaction(params: {
  barcode: string;
  tipe_transaksi: TransactionType;
  jumlah: number;
  tujuan_atau_sumber: string;
  catatan: string;
  user: UserProfile;
}): Promise<{ transaction: TransaksiStok; item: MasterBarang }> {
  return withLock(() => {
    const db = readDbSync();
    const cleanBarcode = params.barcode.trim();

    if (!Number.isInteger(params.jumlah) || params.jumlah <= 0) {
      throw new Error('Jumlah transaksi harus bilangan bulat lebih besar dari 0.');
    }
    if (!params.tujuan_atau_sumber.trim()) {
      throw new Error('Sumber atau tujuan barang wajib diisi.');
    }

    const idx = db.items.findIndex((i) => i.barcode === cleanBarcode);
    if (idx === -1) {
      throw new Error(`Barang dengan barcode "${cleanBarcode}" tidak ditemukan.`);
    }

    const item = db.items[idx];
    if (!item.status_aktif) {
      throw new Error(`Barang "${item.nama_barang}" berstatus nonaktif.`);
    }

    const stokSebelum = item.stok_saat_ini;
    let stokSesudah = stokSebelum;

    if (params.tipe_transaksi === 'masuk') {
      stokSesudah = stokSebelum + params.jumlah;
    } else {
      if (stokSebelum < params.jumlah) {
        throw new Error(
          `Stok tidak mencukupi! Stok saat ini: ${stokSebelum} ${item.satuan}, diminta keluar: ${params.jumlah} ${item.satuan}.`
        );
      }
      stokSesudah = stokSebelum - params.jumlah;
    }

    const now = new Date().toISOString();
    db.items[idx] = {
      ...item,
      stok_saat_ini: stokSesudah,
      updated_at: now,
    };

    const tx: TransaksiStok = {
      id: `tx-${crypto.randomUUID().slice(0, 12)}`,
      barcode: item.barcode,
      barang_id: item.id,
      tipe_transaksi: params.tipe_transaksi,
      jumlah: params.jumlah,
      stok_sebelum: stokSebelum,
      stok_sesudah: stokSesudah,
      tujuan_atau_sumber: params.tujuan_atau_sumber.trim(),
      catatan: params.catatan.trim(),
      dilakukan_oleh: params.user.id,
      dilakukan_oleh_nama: params.user.full_name,
      is_demo: item.is_demo,
      created_at: now,
      nama_barang: item.nama_barang,
      kode_barang: item.kode_barang,
      satuan: item.satuan,
    };

    db.transactions.unshift(tx);
    writeDbSync(db);

    realtimeBus.emit('warehouse_update', {
      table: 'transaksi_stok',
      event: 'INSERT',
      id: tx.id,
      timestamp: now,
    });

    return { transaction: tx, item: db.items[idx] };
  });
}

export async function localListTransactions(
  user: UserProfile
): Promise<TransaksiStok[]> {
  const db = readDbSync();
  const itemMap = new Map(db.items.map((i) => [i.id, i]));

  let list = db.transactions;
  if (user.role === 'petugas_gudang') {
    list = list.filter((tx) => tx.dilakukan_oleh === user.id);
  }

  return list
    .map((tx) => {
      const item = itemMap.get(tx.barang_id);
      return {
        ...tx,
        nama_barang: item?.nama_barang ?? tx.nama_barang ?? 'Barang Dihapus',
        kode_barang: item?.kode_barang ?? tx.kode_barang ?? '-',
        satuan: item?.satuan ?? tx.satuan ?? 'pcs',
      };
    })
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
}
