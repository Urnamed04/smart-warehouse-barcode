'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Users, ShieldCheck, AlertTriangle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useWarehouseRealtime } from '@/hooks/useWarehouseRealtime';
import { UserProfile, UserRole } from '@/types/warehouse';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '@/lib/rbac';

export default function PenggunaClient({
  user,
  mode,
}: {
  user: UserProfile;
  mode: 'supabase' | 'local_demo';
}) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      if (res.ok && Array.isArray(data.users)) {
        setUsers(data.users);
      } else {
        setError(data.error || 'Gagal memuat daftar pengguna.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const { status: realtimeStatus, retry } = useWarehouseRealtime(
    mode,
    fetchUsers
  );

  async function updateUser(
    id: string,
    payload: { role?: UserRole; is_active?: boolean }
  ) {
    setSavingId(id);
    setError(null);
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal memperbarui pengguna.');
        return;
      }
      await fetchUsers();
    } finally {
      setSavingId(null);
    }
  }

  return (
    <AppShell
      user={user}
      mode={mode}
      realtimeStatus={realtimeStatus}
      onRetryRealtime={retry}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600" />
            Pengaturan Pengguna &amp; Role
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola hak akses pengguna. Hanya Admin Perusahaan yang dapat mengubah
            role atau status aktif pengguna.
          </p>
        </div>

        {/* Ringkasan Hak Akses */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['admin', 'kepala_departemen', 'petugas_gudang'] as UserRole[]).map(
            (r) => (
              <div
                key={r}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs"
              >
                <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  {ROLE_LABELS[r]}
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {ROLE_DESCRIPTIONS[r]}
                </p>
              </div>
            )
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase">
                  <th className="py-3 px-4">Nama Pengguna</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status Akun</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Memuat daftar pengguna...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u.id === user.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {u.full_name}
                          {isSelf && (
                            <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              Anda
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          {u.email}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={u.role}
                            disabled={savingId === u.id}
                            onChange={(e) =>
                              updateUser(u.id, {
                                role: e.target.value as UserRole,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                          >
                            <option value="admin">Admin Perusahaan</option>
                            <option value="kepala_departemen">
                              Kepala Departemen
                            </option>
                            <option value="petugas_gudang">
                              Petugas Gudang
                            </option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              u.is_active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {u.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() =>
                              updateUser(u.id, { is_active: !u.is_active })
                            }
                            disabled={savingId === u.id || isSelf}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border disabled:opacity-40 ${
                              u.is_active
                                ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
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
    </AppShell>
  );
}
