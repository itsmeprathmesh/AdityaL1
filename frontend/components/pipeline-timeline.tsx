"use client";

import type { LucideIcon } from "lucide-react";
import { CheckCircle2, Cpu, DatabaseZap, RadioReceiver, Siren, Sparkles } from "lucide-react";
import type { TelemetryPayload } from "@/lib/telemetry";

type PipelineTimelineProps = {
  telemetry: TelemetryPayload;
};

export function PipelineTimeline({ telemetry }: PipelineTimelineProps) {
  const steps: Array<[string, string, LucideIcon]> = [
    ["Data Received", telemetry.hasScienceData ? "CSV rows available" : "Waiting for raw ZIPs", RadioReceiver],
    ["Preprocessing", "FITS/CDF parser stage", DatabaseZap],
    ["Model Running", "Rule/model fusion ready", Cpu],
    ["Prediction Generated", telemetry.latest.flareClass, Sparkles],
    ["Alert Issued", telemetry.alerts[0].status, Siren]
  ];

  return (
    <section id="timeline" className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="glass-panel rounded-lg p-5 lg:p-8">
        <h2 className="font-display text-3xl font-black uppercase text-isro-white">Operational Timeline</h2>
        <div className="mt-8 grid gap-4 lg:grid-cols-5">
          {steps.map(([label, detail, Icon], index) => (
            <div key={String(label)} className="relative rounded border border-white/10 bg-white/[0.04] p-4">
              {index < steps.length - 1 && <div className="absolute left-[calc(100%-4px)] top-8 hidden h-px w-8 bg-isro-cyan/30 lg:block" />}
              <div className="mb-5 flex items-center justify-between">
                <div className="grid h-11 w-11 place-items-center rounded border border-isro-cyan/30 bg-isro-cyan/10 text-isro-cyan">
                  <Icon className="h-5 w-5" />
                </div>
                <CheckCircle2 className="h-5 w-5 text-isro-green" />
              </div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">{label}</p>
              <p className="mt-2 text-sm font-semibold text-isro-white">{detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
