'use client';

import { Plus, Radio, ShieldAlert, Trophy, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { StatusBadge } from '@/components/StatusBadge';
import { useAdmin } from '@/state/AdminContext';
import { MatchStatus, SportType } from '@/types/admin';

const SPORTS: ('All' | SportType)[] = ['All', 'Football', 'Basketball', 'Tennis', 'Other'];

export default function SportsAdminPage() {
  const { matches, channels, updateMatch, addMatch } = useAdmin();

  const [sportFilter, setSportFilter] = useState<'All' | SportType>('All');
  const [showAdd, setShowAdd] = useState(false);

  const [sport, setSport] = useState<SportType>('Football');
  const [competition, setCompetition] = useState('Somali Premier Cup');
  const [venue, setVenue] = useState('Banadir Stadium');
  const [homeTeamName, setHomeTeamName] = useState('');
  const [awayTeamName, setAwayTeamName] = useState('');
  const [minuteOrTime, setMinuteOrTime] = useState('19:30');
  const [hasBroadcast, setHasBroadcast] = useState(true);
  const [licensedChannelId, setLicensedChannelId] = useState(channels[0]?.id ?? '');

  const visibleMatches = useMemo(() => {
    if (sportFilter === 'All') return matches;
    return matches.filter((m) => m.sport === sportFilter);
  }, [matches, sportFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeTeamName.trim() || !awayTeamName.trim()) return;
    addMatch({
      sport,
      competition,
      venue,
      status: 'UPCOMING',
      minuteOrTime,
      dateLabel: 'Tomorrow',
      homeTeamName: homeTeamName.trim(),
      homeShort: homeTeamName.trim().slice(0, 3).toUpperCase(),
      homeColor: '#7C3AED',
      awayTeamName: awayTeamName.trim(),
      awayShort: awayTeamName.trim().slice(0, 3).toUpperCase(),
      awayColor: '#2563EB',
      homeScore: null,
      awayScore: null,
      hasLicensedVideoBroadcast: hasBroadcast,
      licensedChannelId: hasBroadcast ? licensedChannelId : undefined,
      statsProvider: 'SportsData Live Feed',
    });
    setHomeTeamName('');
    setAwayTeamName('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Sports</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Manage live scores, schedules, and licensed video broadcast channel assignments
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl som-gradient-btn text-xs font-bold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Match Fixture
        </button>
      </div>

      <div className="rounded-2xl bg-violet-600/10 border border-violet-500/30 p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-violet-300 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-white">Broadcast Rights Separation:</strong> Sports scores &amp;
          statistics APIs do not automatically grant video broadcasting rights. A live video stream
          is only enabled in mobile when an explicit licensed TV channel is assigned below.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SPORTS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSportFilter(s)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              sportFilter === s
                ? 'bg-violet-600 border-violet-500 text-white'
                : 'bg-[#171D35] border-white/10 text-slate-300'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {visibleMatches.map((m) => {
          const ch = channels.find((c) => c.id === m.licensedChannelId);
          return (
            <div
              key={m.id}
              className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-2 min-w-[260px] flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge
                    label={m.minuteOrTime}
                    tone={
                      m.status === 'LIVE'
                        ? 'live'
                        : m.status === 'UPCOMING'
                        ? 'info'
                        : 'neutral'
                    }
                    dot={m.status === 'LIVE'}
                  />
                  <span className="text-xs font-semibold text-slate-300">
                    {m.sport} • {m.competition}
                  </span>
                  <span className="text-xs text-slate-500">({m.venue})</span>
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: m.homeColor }}
                    >
                      {m.homeShort}
                    </span>
                    <span className="text-sm font-bold text-white">{m.homeTeamName}</span>
                  </div>

                  <div className="px-3 py-1 rounded-xl bg-[#11162A] border border-white/10 text-base font-extrabold text-white">
                    {m.status === 'UPCOMING'
                      ? 'VS'
                      : `${m.homeScore ?? 0} : ${m.awayScore ?? 0}`}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: m.awayColor }}
                    >
                      {m.awayShort}
                    </span>
                    <span className="text-sm font-bold text-white">{m.awayTeamName}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span>Stats: {m.statsProvider}</span>
                  <span>•</span>
                  {m.hasLicensedVideoBroadcast && ch ? (
                    <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                      <Radio className="w-3.5 h-3.5" />
                      Licensed Stream: {ch.name}
                    </span>
                  ) : (
                    <span className="text-amber-300 font-semibold">
                      Scores &amp; Stats Only (No Video Rights)
                    </span>
                  )}
                </div>
              </div>

              {/* Admin Live Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={m.status}
                  onChange={(e) => {
                    const nextStatus = e.target.value as MatchStatus;
                    updateMatch(m.id, {
                      status: nextStatus,
                      homeScore: nextStatus === 'UPCOMING' ? null : m.homeScore ?? 0,
                      awayScore: nextStatus === 'UPCOMING' ? null : m.awayScore ?? 0,
                      minuteOrTime:
                        nextStatus === 'LIVE'
                          ? "LIVE 1'"
                          : nextStatus === 'FINISHED'
                          ? 'FT'
                          : '20:00',
                    });
                  }}
                  className="rounded-xl bg-[#11162A] border border-white/10 px-3 py-2 text-xs font-semibold text-white"
                >
                  <option value="LIVE">LIVE</option>
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="FINISHED">FINISHED</option>
                </select>

                <button
                  type="button"
                  onClick={() =>
                    updateMatch(m.id, {
                      status: 'LIVE',
                      homeScore: (m.homeScore ?? 0) + 1,
                      awayScore: m.awayScore ?? 0,
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-[#11162A] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
                >
                  +1 Home
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateMatch(m.id, {
                      status: 'LIVE',
                      homeScore: m.homeScore ?? 0,
                      awayScore: (m.awayScore ?? 0) + 1,
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-[#11162A] border border-white/10 text-xs font-semibold text-slate-200 hover:border-violet-500/50 cursor-pointer"
                >
                  +1 Away
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateMatch(m.id, {
                      hasLicensedVideoBroadcast: !m.hasLicensedVideoBroadcast,
                      licensedChannelId: !m.hasLicensedVideoBroadcast
                        ? m.licensedChannelId ?? channels[0]?.id
                        : m.licensedChannelId,
                    })
                  }
                  className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    m.hasLicensedVideoBroadcast
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                  }`}
                >
                  {m.hasLicensedVideoBroadcast ? 'Video Licensed' : 'Scores Only'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-[#11162A] border border-white/15 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-violet-400" />
                Add Match Fixture
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={sport}
                onChange={(e) => setSport(e.target.value as SportType)}
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="Football">Football</option>
                <option value="Basketball">Basketball</option>
                <option value="Tennis">Tennis</option>
                <option value="Other">Other</option>
              </select>
              <input
                type="text"
                value={minuteOrTime}
                onChange={(e) => setMinuteOrTime(e.target.value)}
                placeholder="Kickoff Time"
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              />
            </div>

            <input
              type="text"
              value={competition}
              onChange={(e) => setCompetition(e.target.value)}
              placeholder="Competition"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Venue"
              className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={homeTeamName}
                onChange={(e) => setHomeTeamName(e.target.value)}
                placeholder="Home Team"
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                required
              />
              <input
                type="text"
                value={awayTeamName}
                onChange={(e) => setAwayTeamName(e.target.value)}
                placeholder="Away Team"
                className="rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
                required
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={hasBroadcast}
                onChange={(e) => setHasBroadcast(e.target.checked)}
                className="accent-violet-600"
              />
              Assign licensed live video broadcast channel
            </label>

            {hasBroadcast && (
              <select
                value={licensedChannelId}
                onChange={(e) => setLicensedChannelId(e.target.value)}
                className="w-full rounded-xl bg-[#171D35] border border-white/10 px-3 py-2 text-xs text-white"
              >
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.category})
                  </option>
                ))}
              </select>
            )}

            <button
              type="submit"
              className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              Add Fixture
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
