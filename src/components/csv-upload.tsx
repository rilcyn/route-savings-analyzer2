"use client";

import * as React from "react";
import { Button } from "./ui";
import { parseStopsCsv } from "@/lib/csv";
import type { DetailedCsvData } from "@/lib/types";

export function CsvUpload({
  serviceDaysPerMonth,
  fallbackAvgMinutesPerStopOnSite,
  value,
  onChange
}: {
  serviceDaysPerMonth: number;
  fallbackAvgMinutesPerStopOnSite: number;
  value?: DetailedCsvData;
  onChange: (v: DetailedCsvData | undefined) => void;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function handleFile(file: File) {
    setError(null);
    setBusy(true);
    try {
      const parsed = await parseStopsCsv({
        file,
        serviceDaysPerMonth,
        fallbackAvgMinutesPerStopOnSite
      });
      onChange(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to parse CSV.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-slate-900">Stop-level CSV (optional)</div>
          <div className="mt-1 text-xs text-slate-500">
            Columns: <span className="font-semibold">stop_id</span>,{" "}
            <span className="font-semibold">scheduled_pickups_per_week</span>,{" "}
            <span className="font-semibold">baseline_needed_pickup_rate_pct</span> (0–100). Optional:{" "}
            <span className="font-semibold">avg_service_minutes</span>, lat/lon.
          </div>
        </div>
        {value ? (
          <Button variant="secondary" onClick={() => onChange(undefined)}>
            Remove CSV
          </Button>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
          }}
          className="block w-full max-w-sm text-sm text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-slate-800 disabled:opacity-50"
        />
        {busy ? <div className="text-xs text-slate-500">Parsing…</div> : null}
      </div>

      {error ? <div className="mt-3 text-xs font-semibold text-rose-600">{error}</div> : null}

      {value ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <div className="font-semibold text-slate-900">Derived from {value.filename}</div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
            <li>Stops/day (scheduled): {value.derived.stopsPerDayScheduled.toFixed(1)}</li>
            <li>Avg minutes/stop on-site: {value.derived.avgMinutesPerStopOnSite.toFixed(1)}</li>
            <li>Baseline air pull rate: {value.derived.baselineAirPullRatePct.toFixed(1)}%</li>
          </ul>
          {value.derived.notes?.length ? (
            <div className="mt-2 text-[11px] text-slate-500">
              Notes: {value.derived.notes.join(" ")}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

