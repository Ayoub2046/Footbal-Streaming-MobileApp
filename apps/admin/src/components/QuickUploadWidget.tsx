'use client';

import { UploadCloud } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useRef, useState } from 'react';
import { useAdmin } from '@/state/AdminContext';

export function QuickUploadWidget() {
  const router = useRouter();
  const { setPendingQuickFile } = useAdmin();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const forwardFileToUploadPage = (file?: File) => {
    if (file) {
      setPendingQuickFile({
        name: file.name,
        sizeMb: Math.max(120, Math.round(file.size / (1024 * 1024))),
      });
    }
    router.push('/uploads');
  };

  return (
    <div className="rounded-2xl bg-[#171D35] border border-white/[0.08] p-5 flex flex-col justify-between">
      <div>
        <h2 className="text-base font-bold text-white">Upload Movie</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Direct-to-storage background pipeline
        </p>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          forwardFileToUploadPage(dropped);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
        className={`my-4 flex-1 min-h-[170px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-5 text-center cursor-pointer transition ${
          dragging
            ? 'border-violet-400 bg-violet-600/15'
            : 'border-white/15 bg-[#11162A]/70 hover:border-violet-500/60 hover:bg-violet-600/5'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/*,.mp4,.mov,.mkv"
          className="hidden"
          onChange={(e) => forwardFileToUploadPage(e.target.files?.[0])}
        />
        <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-500/35 flex items-center justify-center mb-3">
          <UploadCloud className="w-6 h-6 text-violet-300" />
        </div>
        <p className="text-xs font-medium text-slate-300 leading-relaxed max-w-[200px]">
          Drag &amp; drop a movie file or click to upload
        </p>
        <p className="text-[11px] text-slate-500 mt-1">MP4, MOV, MKV up to 10 GB</p>
      </div>

      <button
        type="button"
        onClick={() => router.push('/uploads')}
        className="w-full som-gradient-btn rounded-xl py-2.5 text-sm font-bold text-white shadow-lg shadow-violet-700/25 cursor-pointer transition"
      >
        Upload Movie
      </button>
    </div>
  );
}
