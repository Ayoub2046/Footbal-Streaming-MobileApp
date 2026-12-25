'use client';

import React, { useMemo, useState } from 'react';
import { ACTIVITY_CHART_SERIES } from '@/data/adminMockData';

type MetricKey = 'users' | 'streams' | 'revenue';
type RangeKey = '7d' | '30d';

export function ActivityChart() {
  const [metric, setMetric] = useState<MetricKey>('users');
  const [range, setRange] = useState<RangeKey>('7d');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const dataset = useMemo(() => ACTIVITY_CHART_SERIES[range], [range]);
  const values = dataset[metric];
  const labels = dataset.labels;

  const width = 680;
  const height = 220;
  const padX = 36;
  const padTop = 22;
  const padBottom = 30;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const ceiling = Math.ceil((maxVal * 1.15) / 100) * 100;
  const floor = Math.max(0, Math.floor((minVal * 0.7) / 100) * 100);
  const span = Math.max(1, ceiling - floor);

  const points = values.map((val, idx) => {
    const x = padX + (idx / Math.max(1, values.length - 1)) * plotW;
    const y = padTop + (1 - (val - floor) / span) * plotH;
    return { x, y, val, label: labels[idx] };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const formatMetricVal = (v: number) =>
    metric === 'revenue' ? `$${v.toLocaleString()}` : v.toLocaleString();

  return (
    <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 flex flex-col justify-between">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-white">Recent Activity</h2>
          <p className="text-xs text-slate-400">
            Platform growth &amp; streaming engagement telemetry
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-[#11162A] border border-white/10 p-0.5 text-xs">
            {(
              [
                { key: 'users', label: 'Users' },
                { key: 'streams', label: 'Streams' },
                { key: 'revenue', label: 'Revenue' },
              ] as { key: MetricKey; label: string }[]
            ).map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetric(m.key)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition ${
                  metric === m.key
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <select
            value={range}
            onChange={(e) => setRange(e.target.value as RangeKey)}
            className="rounded-xl bg-[#11162A] border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-violet-500 cursor-pointer"
            aria-label="Select date range"
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[220px] select-none"
          role="img"
          aria-label="Recent platform activity line chart"
        >
          <defs>
            <linearGradient id="somAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="somLineGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#C026D3" />
              <stop offset="50%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          </defs>

          {/* Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padTop + t * plotH;
            const labelVal = Math.round(ceiling - t * span);
            return (
              <g key={t}>
                <line
                  x1={padX}
                  y1={y}
                  x2={width - padX}
                  y2={y}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray="4 4"
                />
                <text
                  x={padX - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="10"
                  fontWeight="600"
                >
                  {metric === 'revenue' ? `$${labelVal}` : labelVal}
                </text>
              </g>
            );
          })}

          {/* Area & Line */}
          <path d={areaPath} fill="url(#somAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="url(#somLineGrad)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points & X Labels */}
          {points.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={pt.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6.5 : 4.5}
                  fill="#9F67FF"
                  stroke="#080B18"
                  strokeWidth="2"
                />
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  fill={isHovered ? '#FFFFFF' : '#94A3B8'}
                  fontSize="11"
                  fontWeight="600"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && points[hoveredIdx] && (
          <div className="absolute top-2 right-3 px-3 py-1.5 rounded-xl bg-[#080B18]/90 border border-violet-500/40 text-xs shadow-lg pointer-events-none">
            <span className="text-slate-400 mr-2">{points[hoveredIdx].label}:</span>
            <span className="font-bold text-white">
              {formatMetricVal(points[hoveredIdx].val)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
