import Papa from "papaparse";
import type { DetailedCsvData, DetailedDerived, StopRow } from "./types";

function toNumber(v: unknown): number | undefined {
  if (v === null || v === undefined) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function reqNumber(v: unknown, field: string, rowIdx: number): number {
  const n = toNumber(v);
  if (n === undefined) throw new Error(`Row ${rowIdx}: "${field}" must be a number.`);
  return n;
}

function reqString(v: unknown, field: string, rowIdx: number): string {
  const s = String(v ?? "").trim();
  if (!s) throw new Error(`Row ${rowIdx}: "${field}" is required.`);
  return s;
}

export async function parseStopsCsv(args: {
  file: File;
  serviceDaysPerMonth: number;
  fallbackAvgMinutesPerStopOnSite: number;
}): Promise<DetailedCsvData> {
  const text = await args.file.text();
  const parsed = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false
  });

  if (parsed.errors?.length) {
    throw new Error(parsed.errors[0]?.message ?? "Failed to parse CSV.");
  }

  const data = (parsed.data ?? []).filter((r) => Object.keys(r ?? {}).length > 0);
  if (data.length === 0) throw new Error("CSV contained no data rows.");

  const stops: StopRow[] = data.map((r, idx0) => {
    const rowIdx = idx0 + 2; // header is row 1
    const stop_id = reqString(r["stop_id"], "stop_id", rowIdx);
    const stop_name = String(r["stop_name"] ?? "").trim() || undefined;
    const lat = toNumber(r["lat"]);
    const lon = toNumber(r["lon"]);
    const scheduled_pickups_per_week = reqNumber(r["scheduled_pickups_per_week"], "scheduled_pickups_per_week", rowIdx);
    const avg_service_minutes = toNumber(r["avg_service_minutes"]);
    const baseline_needed_pickup_rate_pct = reqNumber(
      r["baseline_needed_pickup_rate_pct"],
      "baseline_needed_pickup_rate_pct",
      rowIdx
    );

    if (scheduled_pickups_per_week < 0) throw new Error(`Row ${rowIdx}: scheduled_pickups_per_week must be >= 0.`);
    if (baseline_needed_pickup_rate_pct < 0 || baseline_needed_pickup_rate_pct > 100) {
      throw new Error(`Row ${rowIdx}: baseline_needed_pickup_rate_pct must be 0-100.`);
    }

    return {
      stop_id,
      stop_name,
      lat,
      lon,
      scheduled_pickups_per_week,
      avg_service_minutes,
      baseline_needed_pickup_rate_pct
    };
  });

  const notes: string[] = [];
  const WEEKS_PER_MONTH = 52 / 12; // ~4.3333
  const serviceDaysPerWeek = Math.max(1, args.serviceDaysPerMonth / WEEKS_PER_MONTH);
  const totalScheduledPerWeek = stops.reduce((sum, s) => sum + s.scheduled_pickups_per_week, 0);
  const scheduledPickupsPerDay = totalScheduledPerWeek / serviceDaysPerWeek;

  // Treat each scheduled pickup as a "stop visit" for time purposes.
  const stopsPerDayScheduled = scheduledPickupsPerDay;

  // Weighted average service minutes (if provided)
  let weightedMinutes = 0;
  let weightedDenom = 0;
  let missingMinutesCount = 0;
  for (const s of stops) {
    if (typeof s.avg_service_minutes === "number" && Number.isFinite(s.avg_service_minutes)) {
      weightedMinutes += s.avg_service_minutes * s.scheduled_pickups_per_week;
      weightedDenom += s.scheduled_pickups_per_week;
    } else {
      missingMinutesCount += 1;
    }
  }
  const avgMinutesPerStopOnSite =
    weightedDenom > 0 ? weightedMinutes / weightedDenom : args.fallbackAvgMinutesPerStopOnSite;
  if (missingMinutesCount > 0) {
    notes.push(
      `${missingMinutesCount} stops missing avg_service_minutes; used route-level average where needed.`
    );
  }

  // Weighted average air pull rate (1 - needed rate)
  let weightedAir = 0;
  for (const s of stops) {
    const air = 1 - s.baseline_needed_pickup_rate_pct / 100;
    weightedAir += air * s.scheduled_pickups_per_week;
  }
  const airPullRate = totalScheduledPerWeek > 0 ? weightedAir / totalScheduledPerWeek : 0;
  const baselineAirPullRatePct = airPullRate * 100;

  const derived: DetailedDerived = {
    scheduledPickupsPerDay,
    stopsPerDayScheduled,
    avgMinutesPerStopOnSite,
    baselineAirPullRatePct,
    notes
  };

  return {
    stops,
    derived,
    filename: args.file.name
  };
}

