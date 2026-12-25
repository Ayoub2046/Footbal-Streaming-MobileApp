import { ArrowUpRight } from 'lucide-react';
import React from 'react';

interface StatCardProps {
  label: string;
  value: string;
  trend: string;
  icon: React.ReactNode;
  accentBg: string;
  subtitle?: string;
}

export function StatCard({
  label,
  value,
  trend,
  icon,
  accentBg,
  subtitle,
}: StatCardProps) {
  return (
    <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 flex items-center gap-4 hover:border-violet-500/35 transition-colors">
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${accentBg}`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-2xl font-extrabold text-white tracking-tight leading-none">
          {value}
        </p>
        <p className="text-xs font-semibold text-slate-300 mt-1.5 truncate">{label}</p>
        <div className="flex items-center gap-1.5 mt-1">
          <span className="inline-flex items-center text-[11px] font-bold text-emerald-400">
            <ArrowUpRight className="w-3.5 h-3.5" />
            {trend}
          </span>
          {subtitle ? (
            <span className="text-[11px] text-slate-400 truncate">{subtitle}</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
