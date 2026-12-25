'use client';

import React from 'react';

interface SomStreamLogoProps {
  subtitle?: string;
  compact?: boolean;
}

export function SomStreamLogo({
  subtitle = 'Admin Panel',
  compact = false,
}: SomStreamLogoProps) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className="flex items-center justify-center rounded-xl shadow-[0_6px_20px_rgba(124,58,237,0.45)]"
        style={{ width: compact ? 34 : 40, height: compact ? 34 : 40 }}
      >
        <svg
          width={compact ? 34 : 40}
          height={compact ? 34 : 40}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="somAdminLogoGrad"
              x1="6"
              y1="8"
              x2="58"
              y2="56"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#EC4899" />
              <stop offset="48%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>
          <path
            d="M16 11.8C16 7.5 20.8 4.9 24.4 7.2L53.2 25.4C56.6 27.6 56.6 32.4 53.2 34.6L24.4 52.8C20.8 55.1 16 52.5 16 48.2V11.8Z"
            stroke="url(#somAdminLogoGrad)"
            strokeWidth="6.5"
            strokeLinejoin="round"
          />
          <path d="M27 22.2L41.5 30L27 37.8V22.2Z" fill="url(#somAdminLogoGrad)" />
        </svg>
      </div>

      <div className="leading-tight">
        <div className="flex items-start gap-0.5">
          <span className="text-[19px] font-extrabold tracking-tight text-white">
            SomStream
          </span>
          <span className="text-[10px] font-bold text-slate-400 mt-0.5">™</span>
        </div>
        {subtitle ? (
          <p className="text-[11px] font-medium text-slate-400 tracking-wide">
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}
