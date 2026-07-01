"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  buildTelemetryPayloadFromPublicData,
  type PublicCatalogRow,
  type PublicFeatureRow,
  type PublicMetadata,
  type TelemetryPayload
} from "@/lib/telemetry";
import { AlertsSection } from "@/components/alerts-section";
import { DashboardGrid } from "@/components/dashboard-grid";
import { EarthImpact } from "@/components/earth-impact";
import { HeroSection } from "@/components/hero-section";
import { MissionFooter } from "@/components/mission-footer";
import { MissionShell } from "@/components/mission-shell";
import { PipelineTimeline } from "@/components/pipeline-timeline";
import { PredictionPanel } from "@/components/prediction-panel";
import { Starfield } from "@/components/starfield";

const ChartsPanel = dynamic(() => import("@/components/charts-panel").then((module) => module.ChartsPanel), {
  ssr: false,
  loading: () => <SectionLoader label="Loading X-ray charts" />
});

const SolarVisualization = dynamic(() => import("@/components/solar-visualization").then((module) => module.SolarVisualization), {
  ssr: false,
  loading: () => <SectionLoader label="Initializing solar visualization" />
});

function LoadingDashboard() {
  return (
    <main className="relative z-10 mx-auto min-h-screen max-w-[1500px] px-4 py-20 sm:px-6 lg:px-8">
      <div className="glass-panel rounded-lg p-8">
        <div className="h-6 w-64 animate-pulse rounded bg-white/10" />
        <div className="mt-5 grid gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="h-40 animate-pulse rounded bg-white/5" />
          ))}
        </div>
      </div>
    </main>
  );
}

function SectionLoader({ label }: { label: string }) {
  return (
    <section className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="glass-panel rounded-lg p-6">
        <div className="h-5 w-64 animate-pulse rounded bg-white/10" />
        <p className="mt-4 text-sm text-slate-500">{label}</p>
      </div>
    </section>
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
        const payload = buildTelemetryPayloadFromPublicData(features, catalog, metadata);
        if (active) {
          setTelemetry(payload);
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

  return (
    <>
      <Starfield />
      <MissionShell />
      {error && (
        <div className="relative z-20 mx-auto max-w-[1500px] px-4 pt-6 sm:px-6 lg:px-8">
          <div className="rounded border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>
        </div>
      )}
      {!telemetry ? (
        <LoadingDashboard />
      ) : (
        <main>
          <HeroSection telemetry={telemetry} />
          <DashboardGrid telemetry={telemetry} />
          <ChartsPanel telemetry={telemetry} />
          <SolarVisualization telemetry={telemetry} />
          <PredictionPanel telemetry={telemetry} />
          <AlertsSection telemetry={telemetry} />
          <EarthImpact telemetry={telemetry} />
          <PipelineTimeline telemetry={telemetry} />
        </main>
      )}
      <MissionFooter />
    </>
  );
}
