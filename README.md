# Smart Warehouse Barcode

Sistem manajemen gudang berbasis website responsif & **PWA (Progressive Web App)** untuk mencatat barang masuk/keluar menggunakan barcode, memantau dashboard secara realtime, dan mengelompokkan pergerakan stok menggunakan **K-Means Clustering**.

## Fitur Utama

- **Autentikasi & RBAC (3 Role)**:
  - **Admin Perusahaan**: Akses penuh (dashboard, master barang + CSV import, transaksi masuk/keluar, seluruh histori, analisis K-Means, kelola pengguna & role).
  - **Kepala Departemen**: Monitoring dashboard, stok, seluruh histori transaksi + export CSV, dan analisis K-Means (read-only).
  - **Petugas Gudang**: Scan barcode, catat barang masuk/keluar, lihat data barang, dan histori transaksi pribadi.
- **Scan Barcode Multi-Mode**:
  - Kamera HP/laptop via `@zxing/browser`
  - Scanner barcode eksternal (USB/Bluetooth keyboard-wedge mode)
  - Input manual barcode
- **Transaksi Stok Atomic**:
  - Menggunakan row-level locking (`SELECT ... FOR UPDATE` pada RPC Supabase `process_stock_transaction` dan mutex lock pada Mode Demo Lokal).
  - Menolak barang keluar jika stok tidak mencukupi (stok tidak pernah negatif).
- **Dashboard Realtime**:
  - Terhubung via **Supabase Realtime** (mode produksi) atau **Server-Sent Events** (Mode Demo Lokal) beserta indikator koneksi dan tombol sambung ulang.
- **Analisis K-Means**:
  - Mengelompokkan barang aktif menjadi 3 cluster (**Pergerakan Tinggi**, **Pergerakan Sedang**, **Pergerakan Rendah**) berdasarkan 5 fitur transaksi keluar pada periode 30/60/90 hari.
- **PWA**: Dapat dipasang (*Add to Home Screen*) di HP Android/iOS maupun desktop.

## Struktur Folder

```text
smart-warehouse-barcode/
├── public/
│   ├── icons/                  # Ikon PWA (192x192 & 512x512)
│   ├── manifest.webmanifest    # Konfigurasi PWA
│   └── sw.js                   # Service worker
├── supabase/
│   ├── migrations/
│   │   └── 001_initial_schema.sql  # Tabel, Trigger, RLS, Atomic RPC, Realtime
│   └── seed.sql                # 12 barang contoh (ditandai is_demo = TRUE)
├── src/
│   ├── app/                    # Halaman Next.js App Router & API Routes
│   │   ├── api/                # REST & SSE API (auth, items, transactions, kmeans, users, realtime)
│   │   ├── barang/             # Halaman Data Barang
│   │   ├── barang-keluar/      # Halaman Barang Keluar
│   │   ├── barang-masuk/       # Halaman Barang Masuk
│   │   ├── dashboard/          # Halaman Dashboard Realtime
│   │   ├── kmeans/             # Halaman Analisis K-Means
│   │   ├── login/              # Halaman Login
│   │   ├── pengguna/           # Halaman Pengaturan Pengguna
│   │   ├── scan/               # Halaman Scan Barcode
│   │   └── transaksi/          # Halaman Histori Transaksi
│   ├── components/             # Komponen UI & Scanner
│   ├── hooks/                  # Hook Realtime (Supabase + SSE)
│   ├── lib/                    # K-Means, RBAC, Auth Session, Local Demo DB, Supabase Client
│   └── types/                  # Definisi TypeScript
└── .env.example                # Contoh environment variables tanpa secret
```

## Instalasi & Menjalankan Secara Lokal

1. Masuk ke folder proyek dan install dependensi:
   ```bash
   cd smart-warehouse-barcode
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   *(Jika `.env.local` dibiarkan kosong untuk `NEXT_PUBLIC_SUPABASE_URL`, aplikasi otomatis berjalan dalam **Mode Demo Lokal** dengan database JSON lokal dan data contoh bertanda `[DEMO]`.)*
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000` di browser.

## Menghubungkan ke Supabase (Produksi)

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** di dashboard Supabase, lalu jalankan isi file `supabase/migrations/001_initial_schema.sql`.
3. (Opsional untuk demo) Jalankan `supabase/seed.sql` untuk mengisi 12 barang contoh.
4. Buat user di **Authentication -> Users** dan atur `role` di tabel `public.profiles` (`admin`, `kepala_departemen`, atau `petugas_gudang`).
5. Salin **Project URL** dan **anon public key** dari **Project Settings -> API** ke `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
6. Restart server Next.js (`npm run dev` atau `npm run build && npm start`).

## Deployment (Agar Bisa Dibuka dari HP & Laptop via Link)

1. Push repository ke GitHub.
2. Deploy ke **Vercel** (atau platform Node.js lain yang mendukung HTTPS).
3. Tambahkan environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) di pengaturan Vercel.
4. Setelah deploy selesai, buka link HTTPS Vercel dari HP maupun laptop. *(HTTPS diperlukan oleh browser HP agar kamera barcode scanner dapat diakses.)*
5. Di HP Chrome/Safari, pilih **Tambahkan ke Layar Utama (Add to Home Screen)** untuk memasang sebagai PWA.

## Akun Demo (Mode Demo Lokal)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin Perusahaan** | `admin@gudang.demo` | `Admin123!` |
| **Kepala Departemen** | `kadep@gudang.demo` | `Kadep123!` |
| **Petugas Gudang** | `petugas@gudang.demo` | `Petugas123!` |
