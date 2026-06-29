"use client";

import { AlertTriangle, CheckCircle2, Flame, Shield, Siren } from "lucide-react";
import type { AlertTone, TelemetryPayload } from "@/lib/telemetry";

type AlertsSectionProps = {
  telemetry: TelemetryPayload;
};

const toneStyles: Record<AlertTone, string> = {
  green: "border-isro-green/35 bg-isro-green/10 text-isro-green",
  yellow: "border-isro-yellow/35 bg-isro-yellow/10 text-isro-yellow",
  orange: "border-isro-orange/35 bg-isro-orange/10 text-isro-orange",
  red: "border-red-400/40 bg-red-500/10 text-red-300",
  cyan: "border-isro-cyan/35 bg-isro-cyan/10 text-isro-cyan"
};

export function AlertsSection({ telemetry }: AlertsSectionProps) {
  const primary = telemetry.alerts[0];
  const alerts = [
    primary,
    {
      status: "Safe" as const,
      title: "Satellite communication",
      message: telemetry.latest.riskLevel === "High" ? "Monitor downlink interruptions." : "No major link disruption indicated.",
      tone: telemetry.latest.riskLevel === "High" ? ("orange" as const) : ("green" as const)
    },
    {
      status: "Moderate" as const,
      title: "Radio blackout watch",
      message: telemetry.latest.flareProbability > 0.4 ? "HF radio routes should stay on watch." : "Radio blackout risk remains minimal.",
      tone: telemetry.latest.flareProbability > 0.4 ? ("yellow" as const) : ("cyan" as const)
    },
    {
      status: "High" as const,
      title: "Power grid impact",
      message: telemetry.latest.flareProbability > 0.7 ? "Escalate grid-space weather advisory." : "No critical grid warning from current output.",
      tone: telemetry.latest.flareProbability > 0.7 ? ("red" as const) : ("green" as const)
    }
  ];

  const icons = [Siren, Shield, AlertTriangle, Flame];

  return (
    <section className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h2 className="font-display text-3xl font-black uppercase text-isro-white">Mission Alerts</h2>
        <p className="mt-2 text-sm leading-6 text-slate-400">Animated advisory cards map forecast state into operational response levels.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {alerts.map((alert, index) => {
          const Icon = icons[index] ?? CheckCircle2;
          return (
            <article key={`${alert.title}-${index}`} className={`glass-panel rounded-lg p-5 transition hover:-translate-y-1 ${toneStyles[alert.tone]}`}>
              <div className="flex items-center justify-between">
                <Icon className="h-6 w-6" />
                <span className="rounded border border-current/30 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.2em]">{alert.status}</span>
              </div>
              <h3 className="mt-5 text-xl font-semibold text-isro-white">{alert.title}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-400">{alert.message}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

