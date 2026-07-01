import { parseCsv } from "./csv";

const MAX_CHART_POINTS = 1600;
const MAX_TEXT_LENGTH = 12000;

export type AlertTone = "green" | "yellow" | "orange" | "red" | "cyan";

export type ChartPoint = {
  timestamp: string;
  solexsSignal: number | null;
  hel1osSignal: number | null;
  flareProbability: number | null;
  riskLevel: string;
};

export type PublicMetadata = {
  project_name?: string;
  problem_statement?: string;
  data_source?: string;
  instruments_used?: string[];
  date_range?: { start?: string | null; end?: string | null };
  number_of_solexs_files?: number;
  number_of_hel1os_files?: number;
  solexs_timeseries_rows?: number;
  hel1os_timeseries_rows?: number;
  full_feature_rows_local?: number;
  full_catalog_rows_local?: number;
  public_feature_rows?: number;
  processing_status?: string;
  note_about_raw_data?: string;
};

export type TelemetryPayload = {
  generatedAt: string;
  hasScienceData: boolean;
  metadata: PublicMetadata;
  latest: {
    timestamp: string;
    flareClass: string;
    flareProbability: number;
    confidence: number;
    riskLevel: string;
    leadTimeMinutes: number | null;
    activeRegion: string;
    energyLevel: string;
    softFlux: number | null;
    hardFlux: number | null;
  };
  charts: {
    combined: ChartPoint[];
    softFlux: Array<{ timestamp: string; value: number | null }>;
    hardFlux: Array<{ timestamp: string; value: number | null }>;
    confidence: Array<{ timestamp: string; value: number | null }>;
  };
  alerts: Array<{
    status: "Safe" | "Moderate" | "High" | "Critical";
    title: string;
    message: string;
    tone: AlertTone;
  }>;
  catalog: Array<Record<string, string>>;
  parserWarnings: string;
  inventoryText: string;
};

type TelemetryInput = {
  combinedCsv: string;
  solexsCsv: string;
  hel1osCsv: string;
  flareCatalogCsv: string;
  parserWarnings: string;
  inventoryText: string;
};

export type PublicFeatureRow = {
  timestamp?: string;
  solexs_signal?: number | string | null;
  hel1os_signal?: number | string | null;
  flare_probability?: number | string | null;
  combined_risk_score?: number | string | null;
};

export type PublicCatalogRow = {
  timestamp?: string;
  flare_probability?: number | string | null;
  risk_level?: string;
  predicted_class?: string;
  lead_time?: string;
  lead_time_minutes?: number | string | null;
  reason?: string;
};

function sampleEvenly<T>(rows: T[], maxRows = MAX_CHART_POINTS): T[] {
  if (rows.length <= maxRows) {
    return rows;
  }

  const lastIndex = rows.length - 1;
  const step = lastIndex / (maxRows - 1);

  return Array.from({ length: maxRows }, (_, index) => rows[Math.round(index * step)]);
}

function truncateText(value: string, maxLength = MAX_TEXT_LENGTH): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }

  return `${trimmed.slice(0, maxLength)}\n... truncated for dashboard transport; see outputs/zip_file_inventory.txt for the full file list.`;
}

function toNumber(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toFlexibleNumber(value: string | number | null | undefined): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (value === null || value === undefined) {
    return null;
  }
  return toNumber(String(value));
}

function probabilityToClass(probability: number): string {
  if (probability >= 0.82) {
    return "X-Class Watch";
  }
  if (probability >= 0.7) {
    return "M-Class Likely";
  }
  if (probability >= 0.4) {
    return "C-Class Watch";
  }
  if (probability > 0) {
    return "Quiet Sun";
  }
  return "Awaiting Data";
}

function energyLabel(softFlux: number | null, hardFlux: number | null): string {
  if (softFlux === null && hardFlux === null) {
    return "Not calibrated";
  }

  const total = (softFlux ?? 0) + (hardFlux ?? 0);
  if (total >= 10) {
    return "Elevated";
  }
  if (total >= 3) {
    return "Nominal Watch";
  }
  return "Quiet";
}

export function riskToneForLevel(level: string): AlertTone {
  const normalized = level.toLowerCase();
  if (normalized.includes("high") || normalized.includes("critical")) {
    return "red";
  }
  if (normalized.includes("medium")) {
    return "yellow";
  }
  if (normalized.includes("watch")) {
    return "orange";
  }
  if (normalized.includes("low")) {
    return "green";
  }
  return "cyan";
}

function alertForRisk(level: string, probability: number): TelemetryPayload["alerts"][number] {
  const normalized = level.toLowerCase();

  if (normalized.includes("high")) {
    return {
      status: "Critical",
      title: "Flare escalation possible",
      message: `Solar flare probability is ${(probability * 100).toFixed(1)}%. Prepare impact monitoring.`,
      tone: "red"
    };
  }

  if (normalized.includes("medium")) {
    return {
      status: "High",
      title: "Medium risk interval active",
      message: "Soft X-ray rise and hard X-ray activity require continuous watch.",
      tone: "orange"
    };
  }

  if (normalized.includes("watch")) {
    return {
      status: "Moderate",
      title: "Watch conditions detected",
      message: "Mission telemetry suggests early solar activity signatures.",
      tone: "yellow"
    };
  }

  return {
    status: "Safe",
    title: "Nominal solar conditions",
    message: "No elevated flare interval is currently detected from available outputs.",
    tone: normalized.includes("low") ? "green" : "cyan"
  };
}

export function buildTelemetryPayload(input: TelemetryInput, generatedAt = new Date()): TelemetryPayload {
  const combinedRows = parseCsv(input.combinedCsv);
  const catalog = parseCsv(input.flareCatalogCsv);

  const combined = combinedRows
    .map<ChartPoint>((row) => ({
      timestamp: row.timestamp,
      solexsSignal: toNumber(row.solexs_signal),
      hel1osSignal: toNumber(row.hel1os_signal),
      flareProbability: toNumber(row.flare_probability),
      riskLevel: row.risk_level || "Unknown"
    }))
    .filter((row) => row.timestamp);

  const latestPoint = combined.at(-1);
  const hasScienceData = Boolean(latestPoint);
  const probability = latestPoint?.flareProbability ?? 0;
  const riskLevel = latestPoint?.riskLevel ?? "Standby";
  const softFlux = latestPoint?.solexsSignal ?? null;
  const hardFlux = latestPoint?.hel1osSignal ?? null;
  const latestRow = hasScienceData ? combinedRows[combinedRows.length - 1] : undefined;
  const leadTime = toNumber(latestRow?.lead_time_minutes);
  const sampledCombined = sampleEvenly(combined);

  return {
    generatedAt: generatedAt.toISOString(),
    hasScienceData,
    metadata: {},
    latest: {
      timestamp: latestPoint?.timestamp ?? "Awaiting mission data",
      flareClass: probabilityToClass(probability),
      flareProbability: probability,
      confidence: Math.round(probability * 100),
      riskLevel,
      leadTimeMinutes: leadTime,
      activeRegion: hasScienceData ? "Auto-detected X-ray source" : "Awaiting FITS/CDF mapping",
      energyLevel: energyLabel(softFlux, hardFlux),
      softFlux,
      hardFlux
    },
    charts: {
      combined: sampledCombined,
      softFlux: sampledCombined.map((point) => ({ timestamp: point.timestamp, value: point.solexsSignal })),
      hardFlux: sampledCombined.map((point) => ({ timestamp: point.timestamp, value: point.hel1osSignal })),
      confidence: sampledCombined.map((point) => ({
        timestamp: point.timestamp,
        value: point.flareProbability === null ? null : Math.round(point.flareProbability * 100)
      }))
    },
    alerts: [alertForRisk(riskLevel, probability)],
    catalog,
    parserWarnings: truncateText(input.parserWarnings),
    inventoryText: truncateText(input.inventoryText)
  };
}

export function buildTelemetryPayloadFromPublicData(
  features: PublicFeatureRow[],
  catalog: PublicCatalogRow[],
  metadata: PublicMetadata,
  generatedAt = new Date()
): TelemetryPayload {
  const catalogByTimestamp = new Map(catalog.filter((row) => row.timestamp).map((row) => [row.timestamp, row]));
  const combined = features
    .map<ChartPoint>((row) => {
      const matched = row.timestamp ? catalogByTimestamp.get(row.timestamp) : undefined;
      return {
        timestamp: row.timestamp ?? "",
        solexsSignal: toFlexibleNumber(row.solexs_signal),
        hel1osSignal: toFlexibleNumber(row.hel1os_signal),
        flareProbability: toFlexibleNumber(row.flare_probability) ?? toFlexibleNumber(row.combined_risk_score),
        riskLevel: matched?.risk_level ?? "Unknown"
      };
    })
    .filter((row) => row.timestamp);

  const latestPoint = combined.at(-1);
  const latestCatalog = [...catalog].reverse().find((row) => row.timestamp === latestPoint?.timestamp) ?? catalog.at(-1);
  const hasScienceData = Boolean(latestPoint);
  const probability = latestPoint?.flareProbability ?? toFlexibleNumber(latestCatalog?.flare_probability) ?? 0;
  const riskLevel = latestCatalog?.risk_level ?? latestPoint?.riskLevel ?? "Standby";
  const softFlux = latestPoint?.solexsSignal ?? null;
  const hardFlux = latestPoint?.hel1osSignal ?? null;
  const leadTime = toFlexibleNumber(latestCatalog?.lead_time_minutes);
  const sampledCombined = sampleEvenly(combined);

  return {
    generatedAt: generatedAt.toISOString(),
    hasScienceData,
    metadata,
    latest: {
      timestamp: latestPoint?.timestamp ?? "Awaiting mission data",
      flareClass: latestCatalog?.predicted_class ?? probabilityToClass(probability),
      flareProbability: probability,
      confidence: Math.round(probability * 100),
      riskLevel,
      leadTimeMinutes: leadTime,
      activeRegion: hasScienceData ? "Auto-detected X-ray source" : "Awaiting FITS/CDF mapping",
      energyLevel: energyLabel(softFlux, hardFlux),
      softFlux,
      hardFlux
    },
    charts: {
      combined: sampledCombined,
      softFlux: sampledCombined.map((point) => ({ timestamp: point.timestamp, value: point.solexsSignal })),
      hardFlux: sampledCombined.map((point) => ({ timestamp: point.timestamp, value: point.hel1osSignal })),
      confidence: sampledCombined.map((point) => ({
        timestamp: point.timestamp,
        value: point.flareProbability === null ? null : Math.round(point.flareProbability * 100)
      }))
    },
    alerts: [alertForRisk(riskLevel, probability)],
    catalog: catalog.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, String(value ?? "")]))),
    parserWarnings: metadata.note_about_raw_data ?? "",
    inventoryText: metadata.processing_status ?? ""
  };
}
