"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { ScenarioOutputs, SensitivityTable } from "@/lib/types";
import { formatCurrency, formatNumber } from "@/lib/format";

function CurrencyTooltip({
  active,
  payload,
  label
}: {
  active?: boolean;
  payload?: any[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-soft">
      <div className="font-semibold text-slate-900">{label}</div>
      <div className="mt-2 space-y-1">
        {payload.map((p) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-6">
            <div className="text-slate-600">{p.name}</div>
            <div className="font-semibold text-slate-900">{formatCurrency(p.value)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ScenarioBarChart({ scenarios }: { scenarios: ScenarioOutputs[] }) {
  const data = React.useMemo(
    () =>
      scenarios.map((s) => ({
        name: s.label,
        totalSavings: s.savings.totalSavingsPerMonth,
        netBenefit: s.financials.netMonthlyBenefit
      })),
    [scenarios]
  );

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ left: 8, right: 8, top: 10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fill: "#475569", fontSize: 12 }} />
          <YAxis
            tick={{ fill: "#475569", fontSize: 12 }}
            tickFormatter={(v) => formatNumber(v, 0)}
          />
          <Tooltip content={<CurrencyTooltip />} />
          <Legend />
          <Bar name="Total savings / mo" dataKey="totalSavings" fill="#0f172a" radius={[8, 8, 0, 0]} />
          <Bar name="Net benefit / mo" dataKey="netBenefit" fill="#2563eb" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SensitivityLineChart({ sensitivity }: { sensitivity: SensitivityTable }) {
  const data = sensitivity.rows.map((r) => ({
    airPull: r.airPullReductionPct,
    netBenefit: r.netMonthlyBenefit,
    payback: Number.isFinite(r.paybackMonths) ? r.paybackMonths : null
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ left: 8, right: 8, top: 10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="airPull"
            tick={{ fill: "#475569", fontSize: 12 }}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis
            tick={{ fill: "#475569", fontSize: 12 }}
            tickFormatter={(v) => formatNumber(v, 0)}
          />
          <Tooltip content={<CurrencyTooltip />} />
          <Legend />
          <Line
            name="Net benefit / mo"
            type="monotone"
            dataKey="netBenefit"
            stroke="#2563eb"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

