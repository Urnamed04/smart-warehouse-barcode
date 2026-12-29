'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ScanBarcode,
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  BrainCircuit,
  Users,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  RefreshCw,
  Warehouse,
} from 'lucide-react';
import { UserProfile } from '@/types/warehouse';
import { permissions, ROLE_LABELS } from '@/lib/rbac';

interface AppShellProps {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
  realtimeStatus?: 'connected' | 'reconnecting' | 'disconnected';
  onRetryRealtime?: () => void;
  children: React.ReactNode;
}

export default function AppShell({
  user,
  mode,
  realtimeStatus = 'connected',
  onRetryRealtime,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    {
      href: '/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      href: '/scan',
      label: 'Scan Barcode',
      icon: ScanBarcode,
      visible: permissions.canDoStockTransaction(user.role),
      highlight: true,
    },
    {
      href: '/barang-masuk',
      label: 'Barang Masuk',
      icon: ArrowDownToLine,
      visible: permissions.canDoStockTransaction(user.role),
    },
    {
      href: '/barang-keluar',
      label: 'Barang Keluar',
      icon: ArrowUpFromLine,
      visible: permissions.canDoStockTransaction(user.role),
    },
    {
      href: '/barang',
      label: 'Data Barang',
      icon: Package,
      visible: true,
    },
    {
      href: '/transaksi',
      label: 'Histori Transaksi',
      icon: History,
      visible: true,
    },
    {
      href: '/kmeans',
      label: 'Analisis K-Means',
      icon: BrainCircuit,
      visible: permissions.canViewKMeans(user.role),
    },
    {
      href: '/pengguna',
      label: 'Pengaturan Pengguna',
      icon: Users,
      visible: permissions.canManageUsers(user.role),
    },
  ].filter((item) => item.visible);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800 z-30">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shrink-0 shadow-sm">
            <Warehouse className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-tight text-white truncate">
              Smart Warehouse
            </div>
            <div className="text-xs text-blue-300 font-medium">
              Barcode System
            </div>
          </div>
        </div>

        {/* Mode Banner */}
        <div className="px-4 pt-3">
          {mode === 'local_demo' ? (
            <div className="rounded-lg bg-amber-500/15 border border-amber-400/30 px-3 py-2 text-xs text-amber-200">
              <span className="font-semibold block">MODE DEMO LOKAL</span>
              <span className="text-[11px] text-amber-200/80">
                Data contoh tersimpan lokal
              </span>
            </div>
          ) : (
            <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 text-xs text-emerald-200">
              <span className="font-semibold block">SUPABASE TERHUBUNG</span>
              <span className="text-[11px] text-emerald-200/80">
                Database & Auth Produksi
              </span>
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : item.highlight
                    ? 'text-blue-200 bg-blue-950/60 hover:bg-blue-900/70 hover:text-white border border-blue-800/60'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Profile & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Status Realtime</span>
            {realtimeStatus === 'connected' ? (
              <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                <Wifi className="w-3.5 h-3.5" /> Aktif
              </span>
            ) : (
              <button
                onClick={onRetryRealtime}
                className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium"
                title="Klik untuk menyambung ulang"
              >
                <WifiOff className="w-3.5 h-3.5" /> Terputus
              </button>
            )}
          </div>

          <div className="bg-slate-800/80 rounded-lg p-3">
            <div className="text-sm font-semibold text-white truncate">
              {user.full_name}
            </div>
            <div className="text-xs text-blue-300 mt-0.5">
              {ROLE_LABELS[user.role]}
            </div>
            <div className="text-[11px] text-slate-400 truncate mt-0.5">
              {user.email}
            </div>
          </div>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-950/60 hover:text-rose-200 border border-rose-900/50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {loggingOut ? 'Keluar...' : 'Keluar'}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <Warehouse className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate">Smart Warehouse</div>
            <div className="text-[11px] text-slate-300 truncate">
              {ROLE_LABELS[user.role]}
              {mode === 'local_demo' ? ' • Demo' : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {realtimeStatus !== 'connected' && (
            <button
              onClick={onRetryRealtime}
              className="p-2 rounded-lg bg-amber-500/20 text-amber-300"
              title="Koneksi realtime terputus. Coba lagi."
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
            aria-label="Menu navigasi"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-72 max-w-[85vw] h-full bg-slate-900 text-white p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-bold text-base">Menu Gudang</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="text-xs text-slate-300">
                <div className="font-semibold text-white">{user.full_name}</div>
                <div className="text-blue-300">{ROLE_LABELS[user.role]}</div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium bg-rose-600/20 text-rose-300 border border-rose-800"
              >
                <LogOut className="w-4 h-4" /> Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-8 min-w-0">
        {realtimeStatus !== 'connected' && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-amber-800">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                Koneksi realtime terputus. Data tetap aman dan transaksi tetap
                tersimpan di server.
              </span>
            </div>
            {onRetryRealtime && (
              <button
                onClick={onRetryRealtime}
                className="px-3 py-1 rounded-md bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 shrink-0"
              >
                Sambung Ulang
              </button>
            )}
          </div>
        )}

        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">{children}</div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-lg">
        <Link
          href="/dashboard"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium ${
            pathname === '/dashboard' ? 'text-blue-600' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span>Dashboard</span>
        </Link>

        {permissions.canDoStockTransaction(user.role) && (
          <Link
            href="/barang-masuk"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium ${
              pathname === '/barang-masuk'
                ? 'text-emerald-600'
                : 'text-slate-500'
            }`}
          >
            <ArrowDownToLine className="w-5 h-5" />
            <span>Masuk</span>
          </Link>
        )}

        {permissions.canDoStockTransaction(user.role) && (
          <Link
            href="/scan"
            className="flex flex-col items-center -mt-5"
          >
            <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md border-4 border-slate-50">
              <ScanBarcode className="w-6 h-6" />
            </div>
            <span className="text-[11px] font-semibold text-blue-700 mt-0.5">
              Scan
            </span>
          </Link>
        )}

        {permissions.canDoStockTransaction(user.role) && (
          <Link
            href="/barang-keluar"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium ${
              pathname === '/barang-keluar'
                ? 'text-rose-600'
                : 'text-slate-500'
            }`}
          >
            <ArrowUpFromLine className="w-5 h-5" />
            <span>Keluar</span>
          </Link>
        )}

        <Link
          href="/barang"
          className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg text-[11px] font-medium ${
            pathname === '/barang' ? 'text-blue-600' : 'text-slate-500'
          }`}
        >
          <Package className="w-5 h-5" />
          <span>Barang</span>
        </Link>
      </nav>
    </div>
  );
}
