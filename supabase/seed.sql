-- ============================================================
-- Smart Warehouse Barcode - Data Contoh / Demo Seed
-- Catatan: Semua baris demo ditandai is_demo = TRUE
-- ============================================================

-- 12 Master Barang Demo (4 kategori: Elektronik, Kemasan, Alat Tulis, Perlengkapan Safety)
INSERT INTO public.master_barang (
  barcode, kode_barang, nama_barang, kategori, deskripsi, satuan,
  stok_saat_ini, stok_minimum, lokasi_rak, status_aktif, is_demo
) VALUES
  ('8991001000011', 'ELK-001', '[DEMO] Scanner Barcode Wireless 2D', 'Elektronik', 'Scanner barcode bluetooth & USB untuk operasional gudang', 'unit', 24, 5, 'RAK-A1', TRUE, TRUE),
  ('8991001000028', 'ELK-002', '[DEMO] Printer Label Thermal 80mm', 'Elektronik', 'Printer label stiker barcode thermal USB/LAN', 'unit', 4, 5, 'RAK-A1', TRUE, TRUE),
  ('8991001000035', 'ELK-003', '[DEMO] Timbangan Digital Gudang 100kg', 'Elektronik', 'Timbangan platform stainless steel kapasitas 100kg', 'unit', 0, 3, 'RAK-A2', TRUE, TRUE),
  ('8991002000018', 'KMS-001', '[DEMO] Kardus Packing 40x30x30cm', 'Kemasan', 'Kardus double wall tebal untuk pengiriman reguler', 'pcs', 320, 100, 'RAK-B1', TRUE, TRUE),
  ('8991002000025', 'KMS-002', '[DEMO] Lakban Bening 48mm x 90y', 'Kemasan', 'Lakban perekat kuat standar ekspedisi', 'roll', 45, 50, 'RAK-B2', TRUE, TRUE),
  ('8991002000032', 'KMS-003', '[DEMO] Bubble Wrap 125cm x 50m', 'Kemasan', 'Plastik pelindung barang pecah belah', 'roll', 18, 10, 'RAK-B3', TRUE, TRUE),
  ('8991002000049', 'KMS-004', '[DEMO] Stiker Label Thermal 100x150mm', 'Kemasan', 'Roll isi 500 lembar label resi pengiriman', 'roll', 85, 20, 'RAK-B2', TRUE, TRUE),
  ('8991003000015', 'ATK-001', '[DEMO] Spidol Permanen Hitam', 'Alat Tulis', 'Spidol untuk penandaan kardus dan rak', 'pcs', 60, 20, 'RAK-C1', TRUE, TRUE),
  ('8991003000022', 'ATK-002', '[DEMO] Kertas A4 80gsm (Rim)', 'Alat Tulis', 'Kertas cetak surat jalan dan dokumen gudang', 'rim', 14, 15, 'RAK-C2', TRUE, TRUE),
  ('8991004000012', 'SFT-001', '[DEMO] Helm Proyek Safety Kuning', 'Perlengkapan Safety', 'Helm pelindung kepala standar SNI area gudang', 'pcs', 30, 10, 'RAK-D1', TRUE, TRUE),
  ('8991004000029', 'SFT-002', '[DEMO] Sarung Tangan Kerja Katun', 'Perlengkapan Safety', 'Sarung tangan pelindung angkat barang', 'pasang', 120, 30, 'RAK-D2', TRUE, TRUE),
  ('8991004000036', 'SFT-003', '[DEMO] Rompi Safety High Visibility', 'Perlengkapan Safety', 'Rompi reflektor petugas forklift & bongkar muat', 'pcs', 8, 10, 'RAK-D1', TRUE, TRUE)
ON CONFLICT (barcode) DO NOTHING;

-- Catatan: Transaksi demo & 3 akun demo (admin, kepala_departemen, petugas_gudang)
-- dibuat melalui script / dashboard Supabase Auth atau otomatis tersedia di Mode Demo Lokal.
