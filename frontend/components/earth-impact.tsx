"use client";

import type { LucideIcon } from "lucide-react";
import { BatteryCharging, Compass, Orbit, Radio, RadioTower } from "lucide-react";
import type { TelemetryPayload } from "@/lib/telemetry";

type EarthImpactProps = {
  telemetry: TelemetryPayload;
};

function impactLevel(probability: number, threshold: number) {
  return probability >= threshold ? "Watch" : "Nominal";
}

export function EarthImpact({ telemetry }: EarthImpactProps) {
  const probability = telemetry.latest.flareProbability;
  const impacts: Array<[string, string, LucideIcon]> = [
    ["Satellite Communication", impactLevel(probability, 0.45), RadioTower],
    ["GPS Accuracy", impactLevel(probability, 0.55), Compass],
    ["Power Grid Risk", impactLevel(probability, 0.7), BatteryCharging],
    ["Radio Blackout Zones", impactLevel(probability, 0.4), Radio]
  ];

  return (
    <section id="impact" className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <div className="glass-panel relative min-h-[430px] overflow-hidden rounded-lg p-5">
          <h2 className="font-display text-3xl font-black uppercase text-isro-white">Sun-Earth Impact Map</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Operational impact view for communications, GPS, power-grid risk, and radio blackout monitoring.</p>

          <div className="absolute bottom-10 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full border border-isro-cyan/30 bg-[radial-gradient(circle_at_35%_25%,#2979FF_0%,#071330_54%,#05070D_100%)] shadow-glowCyan">
            <div className="absolute left-[18%] top-[28%] h-12 w-20 rounded-full bg-isro-green/20 blur-lg" />
            <div className="absolute right-[18%] top-[58%] h-10 w-24 rounded-full bg-isro-cyan/20 blur-md" />
            <Orbit className="absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 text-isro-cyan/20" />
          </div>
          <div className="absolute right-14 top-28 h-px w-52 origin-left rotate-[154deg] bg-gradient-to-r from-isro-orange to-transparent" />
          <div className="absolute right-10 top-24 rounded-full bg-isro-orange px-3 py-2 text-xs font-bold text-space-black shadow-glowOrange">SUN</div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {impacts.map(([label, status, Icon]) => (
            <article key={String(label)} className="glass-panel rounded-lg p-5">
              <div className="flex items-center justify-between gap-4">
                <Icon className="h-6 w-6 text-isro-cyan" />
                <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase tracking-[0.2em] ${status === "Watch" ? "border-isro-orange/40 bg-isro-orange/10 text-isro-orange" : "border-isro-green/40 bg-isro-green/10 text-isro-green"}`}>
                  {status}
                </span>
              </div>
              <h3 className="mt-5 text-xl font-semibold text-isro-white">{label}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                {status === "Watch" ? "Elevated forecast probability recommends closer operational monitoring." : "No elevated impact threshold crossed by current forecast output."}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
