"use client";

import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TelemetryPayload } from "@/lib/telemetry";

type ChartsPanelProps = {
  telemetry: TelemetryPayload;
};

function EmptyChart({ title }: { title: string }) {
  return (
    <div className="glass-panel flex min-h-80 flex-col rounded-lg p-5">
      <h3 className="font-display text-lg uppercase text-isro-white">{title}</h3>
      <div className="grid flex-1 place-items-center text-center text-sm text-slate-500">
        <span>Awaiting generated science rows</span>
      </div>
    </div>
  );
}

function ChartShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-panel rounded-lg p-5">
      <h3 className="mb-4 font-display text-lg uppercase text-isro-white">{title}</h3>
      <div className="h-72">{children}</div>
    </div>
  );
}

const tooltipStyle = {
  background: "rgba(5, 7, 13, 0.94)",
  border: "1px solid rgba(0, 229, 255, 0.28)",
  borderRadius: 8,
  color: "#F8F9FA"
};

export function ChartsPanel({ telemetry }: ChartsPanelProps) {
  const combined = telemetry.charts.combined;

  return (
    <section className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-4 lg:grid-cols-2">
        {combined.length ? (
          <ChartShell title="Soft X-ray Flux">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={combined}>
                <defs>
                  <linearGradient id="softFlux" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#00E5FF" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#00E5FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(248,249,250,0.08)" vertical={false} />
                <XAxis dataKey="timestamp" hide />
                <YAxis stroke="#64748b" width={48} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area dataKey="solexsSignal" stroke="#00E5FF" fill="url(#softFlux)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartShell>
        ) : (
          <EmptyChart title="Soft X-ray Flux" />
        )}

        {combined.length ? (
          <ChartShell title="Hard X-ray Flux">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={combined}>
                <defs>
                  <linearGradient id="hardFlux" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#FF8C00" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#FF8C00" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(248,249,250,0.08)" vertical={false} />
                <XAxis dataKey="timestamp" hide />
                <YAxis stroke="#64748b" width={48} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area dataKey="hel1osSignal" stroke="#FF8C00" fill="url(#hardFlux)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartShell>
        ) : (
          <EmptyChart title="Hard X-ray Flux" />
        )}

        {combined.length ? (
          <ChartShell title="Prediction Timeline">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={combined}>
                <CartesianGrid stroke="rgba(248,249,250,0.08)" vertical={false} />
                <XAxis dataKey="timestamp" hide />
                <YAxis stroke="#64748b" domain={[0, 1]} width={48} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line dot={false} type="monotone" dataKey="flareProbability" stroke="#00E676" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </ChartShell>
        ) : (
          <EmptyChart title="Prediction Timeline" />
        )}

        {combined.length ? (
          <ChartShell title="Solar Activity Trend">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={combined}>
                <CartesianGrid stroke="rgba(248,249,250,0.08)" vertical={false} />
                <XAxis dataKey="timestamp" hide />
                <YAxis stroke="#64748b" width={48} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line dot={false} type="monotone" dataKey="solexsSignal" stroke="#00E5FF" strokeWidth={2} />
                <Line dot={false} type="monotone" dataKey="hel1osSignal" stroke="#FFD600" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </ChartShell>
        ) : (
          <EmptyChart title="Solar Activity Trend" />
        )}
      </div>
    </section>
  );
}

