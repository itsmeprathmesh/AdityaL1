import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import { buildTelemetryPayload, buildTelemetryPayloadFromPublicData, riskToneForLevel } from "./telemetry";

describe("parseCsv", () => {
  it("parses quoted comma values", () => {
    const rows = parseCsv('timestamp,label\n"2026-01-18T00:00:00","AR, 13952"\n');

    expect(rows).toEqual([
      {
        timestamp: "2026-01-18T00:00:00",
        label: "AR, 13952"
      }
    ]);
  });
});

describe("buildTelemetryPayload", () => {
  it("derives latest telemetry from combined X-ray rows", () => {
    const payload = buildTelemetryPayload({
      combinedCsv:
        "timestamp,solexs_signal,hel1os_signal,flare_probability,risk_level,lead_time_minutes\n" +
        "2026-01-18T00:00:00,1.2,5.1,0.45,Medium,30\n" +
        "2026-01-18T00:01:00,1.8,6.2,0.82,High,15\n",
      solexsCsv: "timestamp,solexs_signal\n2026-01-18T00:01:00,1.8\n",
      hel1osCsv: "timestamp,hel1os_signal\n2026-01-18T00:01:00,6.2\n",
      flareCatalogCsv: "event_id,start_time,end_time,peak_probability,max_risk_level\n1,2026-01-18T00:00:00,2026-01-18T00:01:00,0.82,High\n",
      parserWarnings: "No parser warnings.\n",
      inventoryText: "inventory"
    });

    expect(payload.hasScienceData).toBe(true);
    expect(payload.latest.riskLevel).toBe("High");
    expect(payload.latest.flareProbability).toBe(0.82);
    expect(payload.latest.leadTimeMinutes).toBe(15);
    expect(payload.charts.combined).toHaveLength(2);
    expect(payload.alerts[0].status).toBe("Critical");
  });

  it("returns standby telemetry when outputs are empty", () => {
    const payload = buildTelemetryPayload({
      combinedCsv: "timestamp,solexs_signal,hel1os_signal,flare_probability,risk_level\n",
      solexsCsv: "timestamp,solexs_signal\n",
      hel1osCsv: "timestamp,hel1os_signal\n",
      flareCatalogCsv: "event_id,start_time,end_time,peak_probability,max_risk_level\n",
      parserWarnings: "No parser warnings.\n",
      inventoryText: ""
    });

    expect(payload.hasScienceData).toBe(false);
    expect(payload.latest.riskLevel).toBe("Standby");
    expect(payload.latest.flareClass).toBe("Awaiting Data");
    expect(payload.alerts[0].status).toBe("Safe");
  });

  it("samples large chart payloads without changing the latest telemetry row", () => {
    const rows = Array.from({ length: 2005 }, (_, index) => {
      const probability = index === 2004 ? 0.82 : 0.1;
      const riskLevel = index === 2004 ? "High" : "Low";
      return `2026-01-18T00:${String(index % 60).padStart(2, "0")}:00,${index},${index + 10},${probability},${riskLevel},15`;
    });
    const payload = buildTelemetryPayload({
      combinedCsv: `timestamp,solexs_signal,hel1os_signal,flare_probability,risk_level,lead_time_minutes\n${rows.join("\n")}\n`,
      solexsCsv: "timestamp,solexs_signal\n",
      hel1osCsv: "timestamp,hel1os_signal\n",
      flareCatalogCsv: "event_id,start_time,end_time,peak_probability,max_risk_level\n",
      parserWarnings: "No parser warnings.\n",
      inventoryText: "inventory"
    });

    expect(payload.latest.riskLevel).toBe("High");
    expect(payload.latest.flareProbability).toBe(0.82);
    expect(payload.charts.combined).toHaveLength(1600);
    expect(payload.charts.combined.at(-1)?.solexsSignal).toBe(2004);
  });
});

describe("riskToneForLevel", () => {
  it("maps mission risk levels to alert tones", () => {
    expect(riskToneForLevel("Low")).toBe("green");
    expect(riskToneForLevel("Medium")).toBe("yellow");
    expect(riskToneForLevel("High")).toBe("red");
    expect(riskToneForLevel("Standby")).toBe("cyan");
  });
});

describe("buildTelemetryPayloadFromPublicData", () => {
  it("uses public feature, catalog, and metadata rows for the deployed dashboard", () => {
    const payload = buildTelemetryPayloadFromPublicData(
      [
        {
          timestamp: "2026-06-03T23:59:00",
          solexs_signal: 42,
          hel1os_signal: 7,
          combined_risk_score: 0.45
        }
      ],
      [
        {
          timestamp: "2026-06-03T23:59:00",
          flare_probability: 0.45,
          risk_level: "Medium",
          predicted_class: "C-Class Watch",
          lead_time: "30-60 minutes",
          lead_time_minutes: 30
        }
      ],
      {
        project_name: "SuryaWatch AI",
        problem_statement: "PS15",
        note_about_raw_data: "Raw data processed locally; live dashboard uses optimized processed outputs."
      },
      new Date("2026-07-01T00:00:00Z")
    );

    expect(payload.metadata.project_name).toBe("SuryaWatch AI");
    expect(payload.latest.timestamp).toBe("2026-06-03T23:59:00");
    expect(payload.latest.riskLevel).toBe("Medium");
    expect(payload.latest.flareClass).toBe("C-Class Watch");
    expect(payload.latest.leadTimeMinutes).toBe(30);
    expect(payload.parserWarnings).toContain("Raw data processed locally");
  });
});
