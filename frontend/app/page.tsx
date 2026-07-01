"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  buildTelemetryPayloadFromPublicData,
  type PublicCatalogRow,
  type PublicFeatureRow,
  type PublicMetadata,
  type TelemetryPayload
} from "@/lib/telemetry";

type Metric = {
  label: string;
  value: string;
};

const tooltipStyle = {
  background: "#0d1117",
  border: "1px solid #2f3744",
  borderRadius: 4,
  color: "#ffffff"
};

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function metricValue(value: unknown, fallback: string) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toLocaleString();
  }
  return fallback;
}

function LoadingScreen() {
  return (
    <main className="min-h-screen bg-[#0e1117] px-6 py-14 text-white md:px-20">
      <h1 className="text-4xl font-bold">SuryaWatch AI</h1>
      <p className="mt-8 text-slate-300">Loading processed Aditya-L1 outputs...</p>
    </main>
  );
}

function MetricGrid({ metrics }: { metrics: Metric[] }) {
  return (
    <div className="grid gap-x-12 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
      {metrics.map((metric) => (
        <section key={metric.label} className="min-w-0">
          <p className="text-sm font-bold text-white">{metric.label}</p>
          <p className="mt-2 break-words text-3xl font-normal leading-tight text-white md:text-4xl">{metric.value}</p>
        </section>
      ))}
    </div>
  );
}

function ChartBlock({
  title,
  children
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0">
      <h2 className="mb-4 text-base font-bold text-white">{title}</h2>
      <div className="h-[310px] w-full">{children}</div>
    </section>
  );
}

function EmptyChart() {
  return <div className="grid h-full place-items-center border border-[#303642] text-sm text-slate-400">No processed rows available</div>;
}

function DataTable({ rows }: { rows: Array<Record<string, string>> }) {
  const latestRows = rows.slice(-12).reverse();
  const columns = ["timestamp", "flare_probability", "risk_level", "predicted_class", "lead_time", "reason"];

  if (!latestRows.length) {
    return <p className="text-sm text-slate-400">No flare catalog rows available.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[#303642] text-slate-300">
            {columns.map((column) => (
              <th key={column} className="px-3 py-2 font-bold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {latestRows.map((row, index) => (
            <tr key={`${row.timestamp}-${index}`} className="border-b border-[#202631] text-slate-100">
              {columns.map((column) => (
                <td key={column} className="max-w-[360px] px-3 py-2 align-top">
                  {row[column] || "N/A"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Home() {
  const [telemetry, setTelemetry] = useState<TelemetryPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchJson<T>(url: string, fallback: T): Promise<T> {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        return fallback;
      }
      return (await response.json()) as T;
    }

    async function loadTelemetry() {
      try {
        const [features, catalog, metadata] = await Promise.all([
          fetchJson<PublicFeatureRow[]>("/data/combined_xray_features.json", []),
          fetchJson<PublicCatalogRow[]>("/data/flare_catalog.json", []),
          fetchJson<PublicMetadata>("/data/metadata.json", {})
        ]);
        if (active) {
          setTelemetry(buildTelemetryPayloadFromPublicData(features, catalog, metadata));
          setError(null);
        }
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : "Public data load failed");
        }
      }
    }

    loadTelemetry();
    const timer = window.setInterval(loadTelemetry, 30000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const metrics = useMemo<Metric[]>(() => {
    if (!telemetry) {
      return [];
    }
    const metadata = telemetry.metadata;
    return [
      ["ZIP inventory", "Available"],
      ["SoLEXS CSV", `${metricValue(metadata.solexs_timeseries_rows, "Available")} rows`],
      ["HEL1OS CSV", `${metricValue(metadata.hel1os_timeseries_rows, "Available")} rows`],
      ["Combined CSV", `${metricValue(metadata.full_feature_rows_local, "Available")} rows`],
      ["Parser warnings", "Available"],
      ["Risk level", telemetry.latest.riskLevel],
      ["Flare probability", formatPercent(telemetry.latest.flareProbability)],
      ["Lead time", telemetry.latest.leadTimeMinutes === null ? "N/A" : `${telemetry.latest.leadTimeMinutes} min`],
      ["Predicted class", telemetry.latest.flareClass],
      ["Latest timestamp", telemetry.latest.timestamp]
    ].map(([label, value]) => ({ label, value }));
  }, [telemetry]);

  if (!telemetry) {
    return <LoadingScreen />;
  }

  const combined = telemetry.charts.combined;
  const note =
    telemetry.metadata.note_about_raw_data ??
    "Raw data processed locally; live dashboard uses optimized processed outputs.";

  return (
    <main data-dashboard-ready="true" className="min-h-screen bg-[#0e1117] px-6 py-16 text-white md:px-20">
      <div className="mx-auto max-w-[1280px]">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">SuryaWatch AI</h1>
        <p className="mt-5 max-w-4xl text-base leading-7 text-slate-300">
          PS15 nowcasting and forecasting of solar flares using Aditya-L1 SoLEXS Level-1 soft X-ray data and HEL1OS
          Level-1 hard X-ray data.
        </p>

        {error && <div className="mt-6 border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>}

        <div className="mt-8">
          <MetricGrid metrics={metrics} />
        </div>

        <div className="mt-10 grid gap-10 xl:grid-cols-2">
          <ChartBlock title="SoLEXS soft X-ray signal">
            {combined.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={combined}>
                  <CartesianGrid stroke="#303642" vertical={false} />
                  <XAxis dataKey="timestamp" minTickGap={32} stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} />
                  <YAxis stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} width={68} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line dot={false} type="monotone" dataKey="solexsSignal" stroke="#1f77b4" strokeWidth={1.5} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart />
            )}
          </ChartBlock>

          <ChartBlock title="HEL1OS hard X-ray signal">
            {combined.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={combined}>
                  <CartesianGrid stroke="#303642" vertical={false} />
                  <XAxis dataKey="timestamp" minTickGap={32} stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} />
                  <YAxis stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} width={68} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area dataKey="hel1osSignal" stroke="#ff2b2b" fill="#ff2b2b" fillOpacity={0.82} strokeWidth={1.2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart />
            )}
          </ChartBlock>
        </div>

        <section className="mt-12">
          <h2 className="mb-4 text-base font-bold text-white">Combined flare probability</h2>
          <div className="h-[330px]">
            {combined.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={combined}>
                  <CartesianGrid stroke="#303642" vertical={false} />
                  <XAxis dataKey="timestamp" minTickGap={40} stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} />
                  <YAxis domain={[0, 1]} stroke="#ffffff" tick={{ fill: "#ffffff", fontSize: 12 }} width={68} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area dataKey="flareProbability" stroke="#f6cfd1" fill="#f6cfd1" fillOpacity={0.92} strokeWidth={1.2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyChart />
            )}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="mb-4 text-base font-bold text-white">Flare catalog</h2>
          <DataTable rows={telemetry.catalog} />
        </section>

        <section className="mt-12 grid gap-4 text-sm leading-6 text-slate-300 md:grid-cols-2">
          <div>
            <h2 className="mb-2 text-base font-bold text-white">Processing metadata</h2>
            <p>Project: {telemetry.metadata.project_name ?? "SuryaWatch AI"}</p>
            <p>Problem statement: {telemetry.metadata.problem_statement ?? "PS15"}</p>
            <p>Data source: {telemetry.metadata.data_source ?? "Aditya-L1 SoLEXS L1 + HEL1OS L1"}</p>
            <p>Processing status: {telemetry.metadata.processing_status ?? "processed outputs available"}</p>
          </div>
          <div>
            <h2 className="mb-2 text-base font-bold text-white">Raw data note</h2>
            <p>{note}</p>
          </div>
        </section>
      </div>
    </main>
  );
}
