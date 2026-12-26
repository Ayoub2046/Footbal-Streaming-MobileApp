'use client';

import { CheckCircle2, Smartphone } from 'lucide-react';
import React from 'react';

export default function EmailConfirmedLandingPage() {
  return (
    <div className="min-h-screen bg-[#080B18] text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl bg-[#11162A] border border-violet-500/35 p-8 text-center space-y-5 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9 text-emerald-400" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">Email Confirmed!</h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Your <strong className="text-white">SomStream</strong> account email has been verified.
          Return to the SomStream mobile app and sign in to watch Live TV, Sports, Movies, and
          Series.
        </p>
        <a
          href="somstream://(auth)/login"
          className="inline-flex w-full items-center justify-center gap-2 py-3 px-5 rounded-xl som-gradient-btn text-sm font-bold text-white"
        >
          <Smartphone className="w-4 h-4" />
          Open SomStream App
        </a>
      </div>
    </div>
  );
}
