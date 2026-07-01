"use client";

import { Activity, Atom, Clock3, Gauge, MapPin, Radio, ShieldAlert, Zap } from "lucide-react";
import type { TelemetryPayload } from "@/lib/telemetry";
import { riskToneForLevel } from "@/lib/telemetry";
import { MetricCard } from "./metric-card";

type DashboardGridProps = {
  telemetry: TelemetryPayload;
};

function formatNumber(value: number | null) {
  if (value === null) {
    return "N/A";
  }
  return value.toPrecision(4);
}

export function DashboardGrid({ telemetry }: DashboardGridProps) {
  const latest = telemetry.latest;
  const riskTone = riskToneForLevel(latest.riskLevel);
  const metadata = telemetry.metadata;
  const rawDataNote =
    metadata.note_about_raw_data ?? "Raw data processed locally; live dashboard uses optimized processed outputs.";

  return (
    <section id="dashboard" className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-3xl font-black uppercase text-isro-white sm:text-4xl">Mission Control Dashboard</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            {metadata.project_name ?? "SuryaWatch AI"} · {metadata.problem_statement ?? "PS15"} ·{" "}
            {metadata.data_source ?? "Aditya-L1 SoLEXS L1 + HEL1OS L1"}
          </p>
        </div>
        <div className="rounded border border-isro-cyan/20 bg-isro-cyan/10 px-4 py-2 font-mono text-xs text-isro-cyan">
          LAST UPDATED: {latest.timestamp}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Current Solar Activity" value={telemetry.hasScienceData ? "Tracked" : "Standby"} detail={telemetry.hasScienceData ? "Latest mission CSV row has been parsed into the dashboard." : "Stage real PRADAN files and run the pipeline to activate telemetry."} icon={Activity} tone="cyan" />
        <MetricCard label="Solar Flare Class" value={latest.flareClass} detail="Class estimate derived from flare probability produced by the existing pipeline." icon={Atom} tone="yellow" />
        <MetricCard label="Prediction Confidence" value={`${latest.confidence}%`} detail="Confidence mirrors normalized flare probability from combined X-ray features." icon={Gauge} tone="green" />
        <MetricCard label="Risk Level" value={latest.riskLevel} detail="Mission alert state mapped from Low, Watch, Medium, and High pipeline risk labels." icon={ShieldAlert} tone={riskTone === "red" ? "red" : riskTone === "orange" ? "orange" : riskTone === "yellow" ? "yellow" : "green"} />
        <MetricCard label="Soft X-ray Flux" value={formatNumber(latest.softFlux)} detail="SoLEXS soft X-ray signal after file parsing and timestamp grouping." icon={Radio} tone="cyan" />
        <MetricCard label="Hard X-ray Flux" value={formatNumber(latest.hardFlux)} detail="HEL1OS hard X-ray signal used for spike detection and flare confidence." icon={Zap} tone="orange" />
        <MetricCard label="Active Region" value={latest.activeRegion} detail="Displayed only from available pipeline context; no synthetic active region label is invented." icon={MapPin} tone="yellow" />
        <MetricCard label="Time to Event" value={latest.leadTimeMinutes === null ? "N/A" : `${latest.leadTimeMinutes} min`} detail="Lead-time estimate emitted by the existing forecast product." icon={Clock3} tone="green" />
      </div>

      <div className="mt-4 rounded border border-white/10 bg-white/[0.04] p-4 text-sm leading-6 text-slate-300">
        {rawDataNote}
      </div>
    </section>
  );
}
