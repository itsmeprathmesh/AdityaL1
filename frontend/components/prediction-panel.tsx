"use client";

import { TimerReset } from "lucide-react";
import type { TelemetryPayload } from "@/lib/telemetry";

type PredictionPanelProps = {
  telemetry: TelemetryPayload;
};

export function PredictionPanel({ telemetry }: PredictionPanelProps) {
  const latest = telemetry.latest;
  const probability = Math.round(latest.flareProbability * 100);
  const ringStyle = {
    background: `conic-gradient(#FF8C00 ${probability}%, rgba(248,249,250,0.08) ${probability}% 100%)`
  };

  return (
    <section id="prediction" className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="glass-panel rounded-lg p-5 lg:p-8">
        <div className="grid gap-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div>
            <h2 className="font-display text-3xl font-black uppercase text-isro-white">Prediction Console</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
              Forecast summary produced from combined soft and hard X-ray telemetry. The panel reflects existing output columns and does not modify model behavior.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded border border-white/10 bg-white/[0.04] p-4">
                <p className="text-[11px] uppercase tracking-[0.22em] text-slate-500">Predicted Flare Class</p>
                <p className="mt-2 text-2xl font-bold text-isro-yellow">{latest.flareClass}</p>
              </div>
              <div className="rounded border border-white/10 bg-white/[0.04] p-4">
                <p className="text-[11px] uppercase tracking-[0.22em] text-slate-500">Time to Event</p>
                <p className="mt-2 text-2xl font-bold text-isro-cyan">{latest.leadTimeMinutes === null ? "N/A" : `${latest.leadTimeMinutes} min`}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-[260px_1fr] md:items-center">
            <div className="mx-auto grid h-64 w-64 place-items-center rounded-full p-3" style={ringStyle}>
              <div className="grid h-full w-full place-items-center rounded-full bg-space-black text-center">
                <div>
                  <p className="font-display text-6xl font-black text-isro-white">{probability}%</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.24em] text-slate-500">Probability</p>
                </div>
              </div>
            </div>
            <div className="space-y-4">
              {[
                ["Confidence", `${latest.confidence}%`],
                ["Risk Meter", latest.riskLevel],
                ["Countdown", latest.leadTimeMinutes === null ? "No event timer" : `T-${latest.leadTimeMinutes}:00`]
              ].map(([label, value]) => (
                <div key={label} className="rounded border border-white/10 bg-white/[0.04] p-4">
                  <div className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-slate-500">
                    <TimerReset className="h-4 w-4 text-isro-cyan" />
                    {label}
                  </div>
                  <p className="text-xl font-semibold text-isro-white">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

