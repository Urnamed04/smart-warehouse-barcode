import { StockStatus, UserRole } from '@/types/warehouse';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin Perusahaan',
  kepala_departemen: 'Kepala Departemen',
  petugas_gudang: 'Petugas Gudang',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'Akses penuh: kelola barang, transaksi, pengguna, laporan, dan analisis K-Means.',
  kepala_departemen: 'Melihat dashboard, stok, seluruh histori transaksi, laporan, dan analisis K-Means.',
  petugas_gudang: 'Scan barcode, catat barang masuk/keluar, dan lihat histori transaksi pribadi.',
};

export const permissions = {
  canManageItems: (role: UserRole) => role === 'admin',
  canDoStockTransaction: (role: UserRole) =>
    role === 'admin' || role === 'petugas_gudang',
  canViewAllTransactions: (role: UserRole) =>
    role === 'admin' || role === 'kepala_departemen',
  canManageUsers: (role: UserRole) => role === 'admin',
  canViewKMeans: (role: UserRole) =>
    role === 'admin' || role === 'kepala_departemen',
  canExportReports: (role: UserRole) =>
    role === 'admin' || role === 'kepala_departemen',
};

export function canAccessRoute(role: UserRole, pathname: string): boolean {
  if (pathname.startsWith('/pengguna')) {
    return permissions.canManageUsers(role);
  }
  if (pathname.startsWith('/kmeans')) {
    return permissions.canViewKMeans(role);
  }
  if (pathname.startsWith('/barang-masuk') || pathname.startsWith('/barang-keluar') || pathname.startsWith('/scan')) {
    return permissions.canDoStockTransaction(role);
  }
  return true;
}

export function getStockStatus(stokSaatIni: number, stokMinimum: number): StockStatus {
  if (stokSaatIni <= 0) return 'habis';
  if (stokSaatIni <= stokMinimum) return 'menipis';
  return 'aman';
}

export const STOCK_STATUS_META: Record<
  StockStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  aman: {
    label: 'Aman',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  menipis: {
    label: 'Menipis',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  habis: {
    label: 'Habis',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
};

export function formatDateTimeID(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function formatDateID(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}
