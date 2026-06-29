"use client";

import type { LucideIcon } from "lucide-react";

const toneClasses = {
  cyan: "border-isro-cyan/25 text-isro-cyan shadow-glowCyan",
  orange: "border-isro-orange/30 text-isro-orange shadow-glowOrange",
  green: "border-isro-green/30 text-isro-green",
  yellow: "border-isro-yellow/30 text-isro-yellow",
  red: "border-red-400/40 text-red-300"
};

type MetricCardProps = {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: keyof typeof toneClasses;
};

export function MetricCard({ label, value, detail, icon: Icon, tone = "cyan" }: MetricCardProps) {
  return (
    <article className="glass-panel group rounded-lg p-5 transition duration-300 hover:-translate-y-1 hover:border-isro-cyan/35">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-slate-500">{label}</p>
          <p className="mt-3 text-2xl font-bold text-isro-white">{value}</p>
        </div>
        <div className={`grid h-11 w-11 place-items-center rounded border bg-white/5 ${toneClasses[tone]}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-4 min-h-10 text-sm leading-6 text-slate-400">{detail}</p>
    </article>
  );
}

