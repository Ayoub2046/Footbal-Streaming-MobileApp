'use client';

import { Bell, Send, Users } from 'lucide-react';
import React, { useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';
import { AdminNotificationBroadcast } from '@/types/admin';

export default function NotificationsAdminPage() {
  const { broadcasts, sendBroadcast } = useAdmin();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] =
    useState<AdminNotificationBroadcast['category']>('free_movie');
  const [audience, setAudience] =
    useState<AdminNotificationBroadcast['audience']>('All Users');
  const [sentBanner, setSentBanner] = useState('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    sendBroadcast({ title: title.trim(), body: body.trim(), category, audience });
    setSentBanner(`Dispatched "${title.trim()}" to ${audience}.`);
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">
          Notifications
        </h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Send mobile push announcements for new free movies, live matches, episodes, and renewals
        </p>
      </div>

      {sentBanner ? (
        <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200 font-semibold">
          {sentBanner}
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={handleSend}
          className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-violet-400" />
            Compose Push Broadcast
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Notification Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., New Free Movie Released!"
              className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Message Body
            </label>
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write alert message shown on iOS & Android..."
              className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as AdminNotificationBroadcast['category'])
                }
                className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="free_movie">New Free Movie</option>
                <option value="match">Upcoming / Live Match</option>
                <option value="episode">New Episode</option>
                <option value="subscription">Subscription Reminder</option>
                <option value="system">Platform Notice</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Target Audience
              </label>
              <select
                value={audience}
                onChange={(e) =>
                  setAudience(e.target.value as AdminNotificationBroadcast['audience'])
                }
                className="w-full rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="All Users">All Users</option>
                <option value="Free Tier Users">Free Tier Users</option>
                <option value="Premium Subscribers">Premium Subscribers</option>
                <option value="Sports Followers">Sports Followers</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send Notification
          </button>
        </form>

        <div className="xl:col-span-2 rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">Sent Notification Campaigns</h2>
          <div className="space-y-3">
            {broadcasts.map((bc) => (
              <div
                key={bc.id}
                className="p-4 rounded-xl bg-[#11162A] border border-white/[0.06] space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">{bc.title}</h3>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={bc.category.replace('_', ' ').toUpperCase()} tone="info" />
                    <span className="text-[11px] text-slate-400">{bc.sentAt}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-300">{bc.body}</p>
                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  Audience: <strong className="text-slate-200">{bc.audience}</strong> •{' '}
                  {bc.deliveredCount.toLocaleString()} delivered
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
