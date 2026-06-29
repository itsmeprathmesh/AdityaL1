"use client";

import { Bell, Moon, RadioTower, Satellite, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

function useUtcClock() {
  const [value, setValue] = useState(() => new Date().toUTCString().replace("GMT", "UTC"));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setValue(new Date().toUTCString().replace("GMT", "UTC"));
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return value;
}

export function MissionShell() {
  const utcTime = useUtcClock();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-space-black/72 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <a href="#top" className="flex items-center gap-3" aria-label="SuryaWatch AI home">
          <span className="grid h-11 w-11 place-items-center rounded border border-isro-orange/40 bg-isro-orange/10 shadow-glowOrange">
            <Satellite className="h-5 w-5 text-isro-orange" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-sm uppercase tracking-[0.24em] text-isro-cyan">ISRO Mission</span>
            <span className="block text-sm font-semibold text-isro-white sm:text-base">SuryaWatch AI</span>
          </span>
        </a>

        <div className="hidden items-center gap-2 text-xs text-slate-300 lg:flex">
          <a className="rounded px-3 py-2 hover:bg-white/10" href="#dashboard">
            Dashboard
          </a>
          <a className="rounded px-3 py-2 hover:bg-white/10" href="#prediction">
            Prediction
          </a>
          <a className="rounded px-3 py-2 hover:bg-white/10" href="#impact">
            Impact
          </a>
          <a className="rounded px-3 py-2 hover:bg-white/10" href="#timeline">
            Timeline
          </a>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden rounded border border-isro-green/30 bg-isro-green/10 px-3 py-2 text-xs text-isro-green md:flex">
            <ShieldCheck className="mr-2 h-4 w-4" aria-hidden="true" />
            SYSTEM ONLINE
          </div>
          <div className="hidden min-w-52 rounded border border-white/10 bg-white/5 px-3 py-2 text-right font-mono text-[11px] text-slate-300 xl:block">
            {utcTime}
          </div>
          <button className="grid h-10 w-10 place-items-center rounded border border-white/10 bg-white/5 text-slate-200 transition hover:border-isro-cyan/50 hover:text-isro-cyan" aria-label="Notifications">
            <Bell className="h-4 w-4" />
          </button>
          <button className="grid h-10 w-10 place-items-center rounded border border-white/10 bg-white/5 text-slate-200 transition hover:border-isro-cyan/50 hover:text-isro-cyan" aria-label="Dark theme enabled">
            <Moon className="h-4 w-4" />
          </button>
          <div className="hidden items-center gap-2 rounded border border-isro-cyan/25 bg-isro-cyan/10 px-3 py-2 text-xs text-isro-cyan sm:flex">
            <RadioTower className="h-4 w-4" aria-hidden="true" />
            LIVE LINK
          </div>
        </div>
      </nav>
    </header>
  );
}

