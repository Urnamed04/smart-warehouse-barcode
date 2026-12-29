-- ============================================================
-- Smart Warehouse Barcode - Supabase PostgreSQL Schema
-- Migration: 001_initial_schema.sql
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- 1. TABEL PROFILES (Pengguna & Role)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'petugas_gudang'
    CHECK (role IN ('admin', 'kepala_departemen', 'petugas_gudang')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 2. TABEL MASTER BARANG
-- ============================================================
CREATE TABLE IF NOT EXISTS public.master_barang (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barcode TEXT UNIQUE NOT NULL,
  kode_barang TEXT UNIQUE NOT NULL,
  nama_barang TEXT NOT NULL,
  kategori TEXT NOT NULL,
  deskripsi TEXT NOT NULL DEFAULT '',
  satuan TEXT NOT NULL DEFAULT 'pcs',
  stok_saat_ini INTEGER NOT NULL DEFAULT 0 CHECK (stok_saat_ini >= 0),
  stok_minimum INTEGER NOT NULL DEFAULT 5 CHECK (stok_minimum >= 0),
  lokasi_rak TEXT NOT NULL DEFAULT '',
  status_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_master_barang_barcode ON public.master_barang(barcode);
CREATE INDEX IF NOT EXISTS idx_master_barang_kategori ON public.master_barang(kategori);
CREATE INDEX IF NOT EXISTS idx_master_barang_aktif ON public.master_barang(status_aktif);

-- ============================================================
-- 3. TABEL TRANSAKSI STOK (Masuk & Keluar)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.transaksi_stok (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  barcode TEXT NOT NULL,
  barang_id UUID NOT NULL REFERENCES public.master_barang(id) ON DELETE RESTRICT,
  tipe_transaksi TEXT NOT NULL CHECK (tipe_transaksi IN ('masuk', 'keluar')),
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  stok_sebelum INTEGER NOT NULL CHECK (stok_sebelum >= 0),
  stok_sesudah INTEGER NOT NULL CHECK (stok_sesudah >= 0),
  tujuan_atau_sumber TEXT NOT NULL,
  catatan TEXT NOT NULL DEFAULT '',
  dilakukan_oleh UUID NOT NULL REFERENCES public.profiles(id),
  dilakukan_oleh_nama TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transaksi_barang_id ON public.transaksi_stok(barang_id);
CREATE INDEX IF NOT EXISTS idx_transaksi_created_at ON public.transaksi_stok(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transaksi_tipe ON public.transaksi_stok(tipe_transaksi);
CREATE INDEX IF NOT EXISTS idx_transaksi_user ON public.transaksi_stok(dilakukan_oleh);

-- ============================================================
-- 4. TRIGGER UPDATED_AT OTOMATIS
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_master_barang_updated_at ON public.master_barang;
CREATE TRIGGER trg_master_barang_updated_at
  BEFORE UPDATE ON public.master_barang
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create profile saat user mendaftar via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, is_active)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'petugas_gudang'),
    TRUE
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 5. HELPER FUNCTIONS UNTUK RBAC & RLS
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ============================================================
-- 6. ATOMIC RPC FUNCTION UNTUK TRANSAKSI STOK
-- ============================================================
CREATE OR REPLACE FUNCTION public.process_stock_transaction(
  p_barcode TEXT,
  p_tipe_transaksi TEXT,
  p_jumlah INTEGER,
  p_tujuan_atau_sumber TEXT,
  p_catatan TEXT DEFAULT ''
)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_user_role TEXT;
  v_user_name TEXT;
  v_barang public.master_barang%ROWTYPE;
  v_stok_sebelum INTEGER;
  v_stok_sesudah INTEGER;
  v_tx_id UUID;
  v_created_at TIMESTAMPTZ;
BEGIN
  -- 1. Validasi user & role
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan.';
  END IF;

  SELECT role, full_name INTO v_user_role, v_user_name
  FROM public.profiles
  WHERE id = v_user_id AND is_active = TRUE;

  IF v_user_role IS NULL THEN
    RAISE EXCEPTION 'Akun pengguna tidak aktif atau tidak ditemukan.';
  END IF;

  IF v_user_role NOT IN ('admin', 'petugas_gudang') THEN
    RAISE EXCEPTION 'Akses ditolak: Role % tidak diizinkan melakukan transaksi stok.', v_user_role;
  END IF;

  -- 2. Validasi input
  IF p_tipe_transaksi NOT IN ('masuk', 'keluar') THEN
    RAISE EXCEPTION 'Tipe transaksi harus masuk atau keluar.';
  END IF;

  IF p_jumlah IS NULL OR p_jumlah <= 0 THEN
    RAISE EXCEPTION 'Jumlah transaksi harus lebih besar dari 0.';
  END IF;

  IF trim(COALESCE(p_tujuan_atau_sumber, '')) = '' THEN
    RAISE EXCEPTION 'Sumber atau tujuan barang wajib diisi.';
  END IF;

  -- 3. Lock baris barang secara atomic (SELECT ... FOR UPDATE)
  SELECT * INTO v_barang
  FROM public.master_barang
  WHERE barcode = trim(p_barcode)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Barang dengan barcode "%" tidak ditemukan.', p_barcode;
  END IF;

  IF NOT v_barang.status_aktif THEN
    RAISE EXCEPTION 'Barang "%" berstatus nonaktif dan tidak dapat ditransaksikan.', v_barang.nama_barang;
  END IF;

  v_stok_sebelum := v_barang.stok_saat_ini;

  IF p_tipe_transaksi = 'masuk' THEN
    v_stok_sesudah := v_stok_sebelum + p_jumlah;
  ELSE
    IF v_stok_sebelum < p_jumlah THEN
      RAISE EXCEPTION 'Stok tidak mencukupi! Stok saat ini: %, diminta keluar: %.', v_stok_sebelum, p_jumlah;
    END IF;
    v_stok_sesudah := v_stok_sebelum - p_jumlah;
  END IF;

  -- 4. Update stok barang
  UPDATE public.master_barang
  SET stok_saat_ini = v_stok_sesudah,
      updated_at = NOW()
  WHERE id = v_barang.id;

  -- 5. Catat histori transaksi
  INSERT INTO public.transaksi_stok (
    barcode,
    barang_id,
    tipe_transaksi,
    jumlah,
    stok_sebelum,
    stok_sesudah,
    tujuan_atau_sumber,
    catatan,
    dilakukan_oleh,
    dilakukan_oleh_nama,
    is_demo
  ) VALUES (
    v_barang.barcode,
    v_barang.id,
    p_tipe_transaksi,
    p_jumlah,
    v_stok_sebelum,
    v_stok_sesudah,
    trim(p_tujuan_atau_sumber),
    COALESCE(trim(p_catatan), ''),
    v_user_id,
    v_user_name,
    v_barang.is_demo
  )
  RETURNING id, created_at INTO v_tx_id, v_created_at;

  RETURN jsonb_build_object(
    'transaction_id', v_tx_id,
    'barang_id', v_barang.id,
    'barcode', v_barang.barcode,
    'nama_barang', v_barang.nama_barang,
    'tipe_transaksi', p_tipe_transaksi,
    'jumlah', p_jumlah,
    'stok_sebelum', v_stok_sebelum,
    'stok_sesudah', v_stok_sesudah,
    'created_at', v_created_at
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================
-- 7. ROW LEVEL SECURITY (RLS)
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.master_barang ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaksi_stok ENABLE ROW LEVEL SECURITY;

-- Policies: profiles
DROP POLICY IF EXISTS "profiles_select_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_self_or_admin" ON public.profiles
  FOR SELECT USING (
    auth.uid() = id OR public.get_my_role() IN ('admin', 'kepala_departemen')
  );

DROP POLICY IF EXISTS "profiles_update_admin_only" ON public.profiles;
CREATE POLICY "profiles_update_admin_only" ON public.profiles
  FOR UPDATE USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- Policies: master_barang
DROP POLICY IF EXISTS "barang_select_active_users" ON public.master_barang;
CREATE POLICY "barang_select_active_users" ON public.master_barang
  FOR SELECT USING (public.is_active_user());

DROP POLICY IF EXISTS "barang_insert_admin_only" ON public.master_barang;
CREATE POLICY "barang_insert_admin_only" ON public.master_barang
  FOR INSERT WITH CHECK (public.get_my_role() = 'admin');

DROP POLICY IF EXISTS "barang_update_admin_only" ON public.master_barang;
CREATE POLICY "barang_update_admin_only" ON public.master_barang
  FOR UPDATE USING (public.get_my_role() = 'admin')
  WITH CHECK (public.get_my_role() = 'admin');

-- Policies: transaksi_stok
DROP POLICY IF EXISTS "transaksi_select_by_role" ON public.transaksi_stok;
CREATE POLICY "transaksi_select_by_role" ON public.transaksi_stok
  FOR SELECT USING (
    public.get_my_role() IN ('admin', 'kepala_departemen')
    OR (public.get_my_role() = 'petugas_gudang' AND dilakukan_oleh = auth.uid())
  );

-- Direct INSERT/UPDATE/DELETE pada transaksi_stok diblokir; wajib via RPC process_stock_transaction
DROP POLICY IF EXISTS "transaksi_no_direct_write" ON public.transaksi_stok;
CREATE POLICY "transaksi_no_direct_write" ON public.transaksi_stok
  FOR INSERT WITH CHECK (FALSE);

-- ============================================================
-- 8. REALTIME PUBLICATION
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.master_barang;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transaksi_stok;
