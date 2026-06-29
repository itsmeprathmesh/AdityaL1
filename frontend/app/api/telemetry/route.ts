import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { buildTelemetryPayload } from "@/lib/telemetry";

const OUTPUT_DIR = path.resolve(process.cwd(), "..", "outputs");

async function readOutput(fileName: string): Promise<string> {
  try {
    return await readFile(path.join(OUTPUT_DIR, fileName), "utf8");
  } catch {
    return "";
  }
}

export async function GET() {
  const [combinedCsv, solexsCsv, hel1osCsv, flareCatalogCsv, parserWarnings, inventoryText] = await Promise.all([
    readOutput("combined_xray_timeseries.csv"),
    readOutput("solexs_timeseries.csv"),
    readOutput("hel1os_timeseries.csv"),
    readOutput("flare_catalog.csv"),
    readOutput("parser_warnings.txt"),
    readOutput("zip_file_inventory.txt")
  ]);

  return NextResponse.json(
    buildTelemetryPayload({
      combinedCsv,
      solexsCsv,
      hel1osCsv,
      flareCatalogCsv,
      parserWarnings,
      inventoryText
    })
  );
}

