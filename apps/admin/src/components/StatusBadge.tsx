import React from 'react';

type BadgeTone =
  | 'free'
  | 'premium'
  | 'live'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral'
  | 'info';

const TONE_MAP: Record<BadgeTone, string> = {
  free: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  premium: 'bg-violet-500/15 text-violet-300 border-violet-500/35',
  live: 'bg-red-500/20 text-red-400 border-red-500/35',
  success: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  danger: 'bg-red-500/15 text-red-400 border-red-500/35',
  info: 'bg-blue-500/15 text-blue-300 border-blue-500/35',
  neutral: 'bg-slate-500/15 text-slate-300 border-white/10',
};

export function StatusBadge({
  label,
  tone = 'neutral',
  dot = false,
}: {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border ${TONE_MAP[tone]}`}
    >
      {dot ? (
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            tone === 'live' || tone === 'danger'
              ? 'bg-red-400 animate-pulse'
              : tone === 'success' || tone === 'free'
              ? 'bg-emerald-400'
              : tone === 'warning'
              ? 'bg-amber-400'
              : 'bg-violet-400'
          }`}
        />
      ) : null}
      {label}
    </span>
  );
}
