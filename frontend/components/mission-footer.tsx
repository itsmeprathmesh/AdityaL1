"use client";

import { Github, Mail, Satellite } from "lucide-react";

export function MissionFooter() {
  return (
    <footer className="relative z-10 border-t border-white/10 bg-space-black/80 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <Satellite className="h-6 w-6 text-isro-orange" />
            <p className="font-display text-lg uppercase text-isro-white">SuryaWatch AI</p>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Mission credits: ISRO, Aditya-L1, PS15 Hackathon Team. Built for solar flare nowcasting and forecasting using combined soft and hard X-ray observations.
          </p>
        </div>
        <div className="flex gap-3">
          <a href="#" className="grid h-11 w-11 place-items-center rounded border border-white/10 bg-white/5 text-slate-300 transition hover:border-isro-cyan/40 hover:text-isro-cyan" aria-label="GitHub">
            <Github className="h-5 w-5" />
          </a>
          <a href="mailto:team@example.com" className="grid h-11 w-11 place-items-center rounded border border-white/10 bg-white/5 text-slate-300 transition hover:border-isro-cyan/40 hover:text-isro-cyan" aria-label="Contact">
            <Mail className="h-5 w-5" />
          </a>
        </div>
      </div>
    </footer>
  );
}

