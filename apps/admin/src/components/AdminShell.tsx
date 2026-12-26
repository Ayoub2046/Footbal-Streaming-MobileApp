'use client';

import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  Clapperboard,
  CreditCard,
  Crown,
  Film,
  LayoutDashboard,
  ListVideo,
  LogOut,
  Menu,
  MessageSquare,
  Radio,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Smartphone,
  Trophy,
  Tv,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import { useAdmin } from '@/state/AdminContext';
import { AdminRole } from '@/types/admin';
import { SomStreamLogo } from './SomStreamLogo';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'TV Channels', href: '/channels', icon: Tv },
  { label: 'M3U & Health', href: '/m3u-import', icon: Radio },
  { label: 'Channel Providers', href: '/providers', icon: Server },
  { label: 'Movies', href: '/movies', icon: Film },
  { label: 'Series', href: '/series', icon: Clapperboard },
  { label: 'Episodes', href: '/episodes', icon: ListVideo },
  { label: 'Movie Uploads', href: '/uploads', icon: UploadCloud },
  { label: 'Sports', href: '/sports', icon: Trophy },
  { label: 'Users', href: '/users', icon: Users },
  { label: 'Subscriptions', href: '/subscriptions', icon: Crown },
  { label: 'Payments', href: '/payments', icon: CreditCard },
  { label: 'EVC Merchant', href: '/evc-settings', icon: Smartphone },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Notifications', href: '/notifications', icon: Bell },
  { label: 'SMS Logs', href: '/sms-logs', icon: MessageSquare },
  { label: 'Audit Logs', href: '/audit-logs', icon: ShieldCheck },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isAuthenticated,
    apiSynced,
    currentAdmin,
    movies,
    channels,
    users,
    uploadJobs,
    recentActivity,
    signInAdmin,
    signOutAdmin,
    switchAdminRole,
  } = useAdmin();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [loginEmail, setLoginEmail] = useState('ayoubadamupdy@gmail.com');
  const [loginPassword, setLoginPassword] = useState('12345678');

  const activeJobsCount = uploadJobs.filter(
    (j) =>
      j.stage === 'queued' ||
      j.stage === 'uploading' ||
      j.stage === 'encoding' ||
      j.stage === 'thumbnails'
  ).length;

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; sub: string; href: string }[] = [];

    movies
      .filter((m) => m.title.toLowerCase().includes(q) || m.genre.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((m) =>
        results.push({ label: m.title, sub: `Movie • ${m.accessTier}`, href: '/movies' })
      );

    channels
      .filter((c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) =>
        results.push({ label: c.name, sub: `Channel • ${c.country}`, href: '/channels' })
      );

    users
      .filter((u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((u) =>
        results.push({ label: u.fullName, sub: `User • ${u.subscriptionTier}`, href: '/users' })
      );

    return results.slice(0, 7);
  }, [channels, movies, searchQuery, users]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#080B18] flex items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[560px] h-[560px] rounded-full bg-violet-600/15 blur-[130px] pointer-events-none" />
        <div className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/10 p-8 shadow-2xl relative z-10">
          <div className="flex justify-center mb-6">
            <SomStreamLogo subtitle="Admin Console" />
          </div>
          <h1 className="text-2xl font-bold text-center text-white mb-1">
            Admin Sign In
          </h1>
          <p className="text-sm text-slate-400 text-center mb-6">
            Authorized SomStream administrators &amp; content managers only
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              signInAdmin(loginEmail);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Admin Email
              </label>
              <input
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-500"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-700/25 cursor-pointer transition"
            >
              Sign In to Dashboard
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-white/10 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Role-based access &amp; provider secrets isolated from mobile clients.</span>
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#11162A] border-r border-white/[0.08]">
      <div className="px-5 py-5 border-b border-white/[0.06] flex items-center justify-between">
        <Link href="/" onClick={() => setMobileMenuOpen(false)}>
          <SomStreamLogo subtitle="Admin Panel" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          const Icon = item.icon;
          const dynamicBadge =
            item.href === '/uploads' && activeJobsCount > 0
              ? `${activeJobsCount}`
              : item.badge;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all ${
                isActive
                  ? 'som-gradient-btn text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)]'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={`w-[18px] h-[18px] ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {dynamicBadge ? (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-white/20 text-white">
                  {dynamicBadge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={signOutAdmin}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-semibold text-slate-300 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
        >
          <LogOut className="w-[18px] h-[18px]" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#080B18] text-white">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[264px] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-white/[0.08] bg-[#0D1122]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#171D35] border border-white/10 text-slate-200"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search movies, channels, users, or providers..."
                className="w-full rounded-xl bg-[#171D35] border border-white/[0.08] pl-10 pr-4 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-violet-500/70"
              />

              {searchHits.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl bg-[#11162A] border border-white/10 shadow-2xl overflow-hidden z-50">
                  {searchHits.map((hit, idx) => (
                    <button
                      key={`${hit.href}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        router.push(hit.href);
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-white/[0.05] flex items-center justify-between border-b border-white/[0.05] last:border-b-0 cursor-pointer"
                    >
                      <span className="text-sm font-medium text-white">{hit.label}</span>
                      <span className="text-xs text-violet-300">{hit.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${
                apiSynced
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>{apiSynced ? 'Live Supabase Connected' : 'API Reconnecting...'}</span>
            </div>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifs((v) => !v);
                  setShowProfileMenu(false);
                }}
                className="relative p-2.5 rounded-xl bg-[#171D35] border border-white/[0.08] text-slate-300 hover:text-white cursor-pointer"
                aria-label="Recent admin activity"
              >
                <Bell className="w-[18px] h-[18px]" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#11162A] border border-white/10 shadow-2xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-violet-400" />
                      Admin Feed
                    </span>
                    <Link
                      href="/notifications"
                      onClick={() => setShowNotifs(false)}
                      className="text-xs font-semibold text-violet-400 hover:text-violet-300"
                    >
                      Broadcasts →
                    </Link>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {recentActivity.slice(0, 4).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2.5 rounded-xl bg-[#171D35] border border-white/[0.05]"
                      >
                        <p className="text-xs font-semibold text-white">{ev.title}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{ev.detail}</p>
                        <p className="text-[10px] text-slate-500 mt-1">{ev.timeAgo}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu((v) => !v);
                  setShowNotifs(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-xl bg-[#171D35] border border-white/[0.08] hover:border-violet-500/40 cursor-pointer"
              >
                <Image
                  src={currentAdmin.avatarUrl}
                  alt={currentAdmin.name}
                  width={28}
                  height={28}
                  className="w-7 h-7 rounded-lg object-cover border border-violet-500/50"
                />
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-bold text-white">Admin</p>
                  <p className="text-[10px] text-violet-300">{currentAdmin.role}</p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#11162A] border border-white/10 shadow-2xl p-2 z-50">
                  <div className="px-3 py-2 border-b border-white/10 mb-1">
                    <p className="text-sm font-bold text-white">{currentAdmin.name}</p>
                    <p className="text-xs text-slate-400">{currentAdmin.email}</p>
                  </div>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Preview Role
                  </p>
                  {(
                    ['Super Admin', 'Content Manager', 'Channel Ops', 'Moderator'] as AdminRole[]
                  ).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        switchAdminRole(role);
                        setShowProfileMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                        currentAdmin.role === role
                          ? 'bg-violet-600/25 text-violet-300'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                  <div className="mt-1 pt-1 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        signOutAdmin();
                      }}
                      className="w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
