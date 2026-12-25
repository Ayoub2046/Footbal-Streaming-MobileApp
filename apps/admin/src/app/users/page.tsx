'use client';

import {
  Activity,
  Ban,
  CheckCircle2,
  Eye,
  Search,
  Shield,
  Users as UsersIcon,
  X,
} from 'lucide-react';
import Image from 'next/image';
import React, { useMemo, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';
import { AdminRole, AdminUser } from '@/types/admin';

const ROLES: AdminRole[] = [
  'Super Admin',
  'Content Manager',
  'Channel Ops',
  'Moderator',
  'Subscriber',
];

export default function UsersAdminPage() {
  const { users, toggleUserSuspend, updateUserRole } = useAdmin();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Suspended'>('All');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      const qOk =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q);
      const stOk = statusFilter === 'All' || u.accountStatus === statusFilter;
      return qOk && stOk;
    });
  }, [query, statusFilter, users]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Users</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Search users, inspect subscriptions &amp; activity, manage RBAC roles, and suspend accounts
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-[#171D35] border border-white/10 text-slate-300">
            Active: <strong className="text-emerald-400">{users.filter((u) => u.accountStatus === 'Active').length}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[#171D35] border border-white/10 text-slate-300">
            Suspended: <strong className="text-red-400">{users.filter((u) => u.accountStatus === 'Suspended').length}</strong>
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, email, username, or role..."
            className="w-full rounded-xl bg-[#171D35] border border-white/10 pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex gap-2">
          {(['All', 'Active', 'Suspended'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                statusFilter === st
                  ? 'bg-violet-600 border-violet-500 text-white'
                  : 'bg-[#171D35] border-white/10 text-slate-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#11162A] text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3.5 px-4">User</th>
                <th className="py-3.5 px-4">Role</th>
                <th className="py-3.5 px-4">Subscription</th>
                <th className="py-3.5 px-4">Activity</th>
                <th className="py-3.5 px-4">Account</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <Image
                        src={u.avatarUrl}
                        alt={u.fullName}
                        width={40}
                        height={40}
                        className="w-10 h-10 rounded-xl object-cover border border-white/10"
                      />
                      <div>
                        <p className="font-bold text-white">{u.fullName}</p>
                        <p className="text-xs text-slate-400">
                          {u.email} • {u.country}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    <select
                      value={u.role}
                      onChange={(e) => updateUserRole(u.id, e.target.value as AdminRole)}
                      aria-label={`Role for ${u.fullName}`}
                      className="rounded-lg bg-[#11162A] border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="py-3.5 px-4">
                    <StatusBadge
                      label={`${u.subscriptionTier} (${u.subscriptionStatus})`}
                      tone={
                        u.subscriptionStatus === 'Active'
                          ? 'premium'
                          : u.subscriptionStatus === 'Free Tier'
                          ? 'free'
                          : 'warning'
                      }
                    />
                  </td>

                  <td className="py-3.5 px-4 text-xs text-slate-300">
                    <p>{u.streamsThisMonth} streams • {u.downloadsCount} offline</p>
                    <p className="text-[11px] text-slate-500">Last seen: {u.lastActiveAt}</p>
                  </td>

                  <td className="py-3.5 px-4">
                    <StatusBadge
                      label={u.accountStatus}
                      tone={u.accountStatus === 'Active' ? 'success' : 'danger'}
                      dot
                    />
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#11162A] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Inspect
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleUserSuspend(u.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          u.accountStatus === 'Active'
                            ? 'bg-red-500/10 border-red-500/30 text-red-300 hover:bg-red-500/20'
                            : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {u.accountStatus === 'Active' ? (
                          <>
                            <Ban className="w-3.5 h-3.5" />
                            Suspend
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Reactivate
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-400">
              <UsersIcon className="w-8 h-8 mx-auto mb-2 text-slate-500" />
              No matching users found.
            </div>
          )}
        </div>
      </div>

      {/* User Activity & Subscription Drawer Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <Image
                  src={selectedUser.avatarUrl}
                  alt={selectedUser.fullName}
                  width={48}
                  height={48}
                  className="w-12 h-12 rounded-2xl object-cover border border-violet-500/40"
                />
                <div>
                  <h2 className="text-lg font-bold text-white">{selectedUser.fullName}</h2>
                  <p className="text-xs text-slate-400">
                    {selectedUser.username} • {selectedUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#171D35] border border-white/[0.06] text-xs">
              <div>
                <p className="text-slate-400">Role</p>
                <p className="font-bold text-white mt-0.5 flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-violet-400" />
                  {selectedUser.role}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Plan</p>
                <p className="font-bold text-white mt-0.5">{selectedUser.subscriptionTier}</p>
              </div>
              <div>
                <p className="text-slate-400">Joined</p>
                <p className="font-bold text-white mt-0.5">{selectedUser.joinedAt}</p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-sky-400" />
                Recent Account Activity
              </h3>
              <div className="space-y-2">
                {selectedUser.recentActivity.map((act, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-[#171D35] border border-white/[0.06] text-xs text-slate-200"
                  >
                    {act}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
