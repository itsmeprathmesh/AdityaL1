"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { ArrowDown, Gauge, Radar, Satellite } from "lucide-react";
import type { TelemetryPayload } from "@/lib/telemetry";

type HeroSectionProps = {
  telemetry: TelemetryPayload | null;
};

function SpacecraftIllustration() {
  return (
    <div className="relative mx-auto h-36 w-72 sm:h-44 sm:w-96" aria-hidden="true">
      <div className="absolute left-1/2 top-1/2 h-10 w-20 -translate-x-1/2 -translate-y-1/2 rounded bg-slate-200 shadow-[0_0_22px_rgba(0,229,255,0.35)]" />
      <div className="absolute left-1/2 top-[54%] h-3 w-32 -translate-x-1/2 rounded-full bg-isro-orange" />
      <div className="absolute left-4 top-1/2 h-20 w-28 -translate-y-1/2 border border-isro-cyan/50 bg-isro-blue/20 shadow-glowCyan" />
      <div className="absolute right-4 top-1/2 h-20 w-28 -translate-y-1/2 border border-isro-cyan/50 bg-isro-blue/20 shadow-glowCyan" />
      <div className="absolute left-12 top-[33%] h-1 w-20 bg-isro-cyan/50" />
      <div className="absolute right-12 top-[33%] h-1 w-20 bg-isro-cyan/50" />
      <div className="absolute bottom-1 left-1/2 h-24 w-px -translate-x-1/2 bg-gradient-to-b from-isro-cyan to-transparent" />
    </div>
  );
}

export function HeroSection({ telemetry }: HeroSectionProps) {
  const probability = telemetry?.latest.flareProbability ?? 0;
  const missionStats: Array<[string, string, LucideIcon]> = [
    ["Current Risk", telemetry?.latest.riskLevel ?? "Standby", Gauge],
    ["Confidence", `${telemetry?.latest.confidence ?? 0}%`, Radar],
    ["Aditya-L1 Link", telemetry?.hasScienceData ? "Data Active" : "Standby", Satellite]
  ];

  return (
    <section id="top" className="relative z-10 mx-auto min-h-[calc(100vh-72px)] max-w-[1500px] px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid min-h-[78vh] items-center gap-10 lg:grid-cols-[1.02fr_0.98fr]">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
          <h1 className="max-w-4xl font-display text-5xl font-black uppercase leading-[0.95] tracking-normal text-isro-white sm:text-7xl lg:text-8xl">
            AI Powered Solar Flare Forecasting
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
            SuryaWatch AI fuses Aditya-L1 soft and hard X-ray observations into a live nowcasting console for flare risk, confidence, mission alerts, and space-weather impact assessment.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href="#dashboard" className="group inline-flex items-center justify-center rounded border border-isro-orange/60 bg-isro-orange px-5 py-3 text-sm font-bold uppercase tracking-[0.16em] text-space-black shadow-glowOrange transition hover:-translate-y-0.5">
              Explore Dashboard
              <ArrowDown className="ml-2 h-4 w-4 transition group-hover:translate-y-0.5" />
            </a>
            <a href="#prediction" className="inline-flex items-center justify-center rounded border border-isro-cyan/50 bg-isro-cyan/10 px-5 py-3 text-sm font-bold uppercase tracking-[0.16em] text-isro-cyan transition hover:-translate-y-0.5 hover:bg-isro-cyan/15">
              Live Prediction
            </a>
            <a href="#science" className="inline-flex items-center justify-center rounded border border-white/10 bg-white/5 px-5 py-3 text-sm font-bold uppercase tracking-[0.16em] text-slate-200 transition hover:-translate-y-0.5 hover:border-white/20">
              Learn More
            </a>
          </div>

          <div className="mt-10 grid max-w-3xl gap-3 sm:grid-cols-3">
            {missionStats.map(([label, value, Icon]) => (
              <div key={String(label)} className="glass-panel rounded-lg p-4">
                <Icon className="mb-3 h-5 w-5 text-isro-cyan" />
                <p className="text-[11px] uppercase tracking-[0.24em] text-slate-500">{label}</p>
                <p className="mt-1 text-lg font-semibold text-isro-white">{value}</p>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div className="relative" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.12, duration: 0.8 }}>
          <div className="relative mx-auto aspect-square max-w-[620px] rounded-full border border-isro-orange/20 bg-[radial-gradient(circle,#FFD600_0%,#FF8C00_30%,rgba(255,140,0,0.18)_55%,transparent_72%)] shadow-[0_0_120px_rgba(255,140,0,0.38)]">
            <div className="absolute inset-8 rounded-full bg-[radial-gradient(circle_at_35%_30%,#FFF7AA_0%,#FFD600_18%,#FF8C00_48%,#7A2500_100%)] opacity-95" />
            <div className="absolute left-[22%] top-[31%] h-8 w-14 rounded-full bg-isro-yellow/50 blur-md" />
            <div className="absolute right-[22%] top-[48%] h-10 w-20 rounded-full bg-isro-orange/70 blur-lg" />
            <div className="absolute inset-0 rounded-full border border-isro-yellow/20" style={{ animation: "pulse-ring 2.8s ease-out infinite" }} />
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2">
              <SpacecraftIllustration />
            </div>
          </div>
          <div className="glass-panel absolute bottom-6 right-0 rounded-lg p-4">
            <p className="text-[11px] uppercase tracking-[0.24em] text-isro-cyan">Flare Probability</p>
            <p className="mt-1 font-display text-4xl text-isro-yellow">{Math.round(probability * 100)}%</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
