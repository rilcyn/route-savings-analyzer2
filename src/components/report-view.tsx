"use client";

import * as React from "react";
import type { RouteAnalysis } from "@/lib/types";
import { formatCurrency, formatMonths, formatNumber, formatPct } from "@/lib/format";
import { ScenarioBarChart, SensitivityLineChart } from "./charts";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="text-sm font-semibold text-slate-900">{title}</div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export const ReportView = React.forwardRef<
  HTMLDivElement,
  { route: RouteAnalysis; haulerName: string; reportDate: string }
>(function ReportView({ route, haulerName, reportDate }, ref) {
  const c = route.computed;
  if (!c) {
    return (
      <div ref={ref} className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="text-sm font-semibold text-slate-900">Customer Savings Report</div>
        <div className="mt-2 text-sm text-slate-600">
          No computed results yet. Return to Analyze to generate results.
        </div>
      </div>
    );
  }

  const base = c.baseScenario;
  const scenarios = c.scenarios;
  const sensitivity = c.sensitivity;

  const execSummary = (() => {
    const savings = base.uncertainty.totalSavingsPerMonthLow === base.uncertainty.totalSavingsPerMonthHigh
      ? formatCurrency(base.savings.totalSavingsPerMonth)
      : `${formatCurrency(base.uncertainty.totalSavingsPerMonthLow)}–${formatCurrency(base.uncertainty.totalSavingsPerMonthHigh)}`;

    const net = `${formatCurrency(base.uncertainty.netMonthlyBenefitLow)}–${formatCurrency(base.uncertainty.netMonthlyBenefitHigh)}`;

    const payback = base.financials.netMonthlyBenefit > 0
      ? `${formatMonths(base.uncertainty.paybackMonthsLow)}–${formatMonths(base.uncertainty.paybackMonthsHigh)}`
      : "No payback under current assumptions";

    return `Based on the inputs provided and industry benchmarks, deploying fill sensors on this route is estimated to save ${savings} per month, with a net monthly benefit of ${net}. Estimated payback: ${payback}.`;
  })();

  return (
    <div ref={ref} className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-lg font-bold text-slate-900">Customer Savings Report</div>
            <div className="mt-1 text-sm text-slate-600">
              {route.inputs.customerName || "Customer"} • {route.routeName} • {reportDate}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Prepared by: {haulerName || "Hauler"} • Region: {route.inputs.region}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
            <div className="font-semibold text-slate-900">Scenario: Base</div>
            <div className="mt-1">Air pull reduction: {formatPct(base.params.achievableAirPullReductionPct, 0)}</div>
            <div>Miles reduction: {formatPct(base.params.milesReductionPct, 0)}</div>
          </div>
        </div>
        <div className="mt-4 text-sm text-slate-700">{execSummary}</div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title="Savings & ROI (Base, with uncertainty band)">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Total savings / month</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {formatCurrency(base.uncertainty.totalSavingsPerMonthLow)}–{formatCurrency(base.uncertainty.totalSavingsPerMonthHigh)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Net benefit / month</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {formatCurrency(base.uncertainty.netMonthlyBenefitLow)}–{formatCurrency(base.uncertainty.netMonthlyBenefitHigh)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Payback (months)</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {base.financials.netMonthlyBenefit > 0
                  ? `${formatMonths(base.uncertainty.paybackMonthsLow)}–${formatMonths(base.uncertainty.paybackMonthsHigh)}`
                  : "No payback"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Annual net benefit</div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {formatCurrency(base.financials.annualNetBenefit)}
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-900">Savings breakdown (monthly)</div>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <div className="text-slate-600">Labor</div>
              <div className="text-right font-semibold text-slate-900">
                {formatCurrency(base.savings.laborSavingsPerDay * c.effectiveInputs.serviceDaysPerMonth)}
              </div>
              <div className="text-slate-600">Fuel</div>
              <div className="text-right font-semibold text-slate-900">
                {formatCurrency(base.savings.fuelSavingsPerDay * c.effectiveInputs.serviceDaysPerMonth)}
              </div>
              <div className="text-slate-600">Maintenance</div>
              <div className="text-right font-semibold text-slate-900">
                {formatCurrency(base.savings.maintenanceSavingsPerDay * c.effectiveInputs.serviceDaysPerMonth)}
              </div>
              <div className="text-slate-600">Overflow</div>
              <div className="text-right font-semibold text-slate-900">
                {formatCurrency(base.savings.overflowSavingsPerMonth)}
              </div>
              <div className="text-slate-600">Emergency pickups</div>
              <div className="text-right font-semibold text-slate-900">
                {formatCurrency(base.savings.emergencySavingsPerMonth)}
              </div>
              <div className="text-slate-600">Fixed cost realization</div>
              <div className="text-right font-semibold text-slate-900">
                {formatCurrency(base.savings.fixedCostSavingsPerDay * c.effectiveInputs.serviceDaysPerMonth)}
              </div>
              {base.savings.overheadPenaltyPerMonth > 0 ? (
                <>
                  <div className="text-slate-600">Overhead allocation (penalty)</div>
                  <div className="text-right font-semibold text-slate-900">
                    –{formatCurrency(base.savings.overheadPenaltyPerMonth)}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </Section>

        <Section title="Scenarios & sensitivity">
          <div className="text-xs text-slate-600">
            Conservative/Base/Aggressive scenario presets plus sensitivity on air pull reduction.
          </div>
          <div className="mt-4">
            <ScenarioBarChart scenarios={scenarios} />
          </div>
          <div className="mt-6">
            <div className="text-xs font-semibold text-slate-900">Air pull sensitivity</div>
            <div className="mt-3">
              <SensitivityLineChart sensitivity={sensitivity} />
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Air pull reduction</th>
                    <th className="py-2 pr-4">Net benefit / mo</th>
                    <th className="py-2 pr-4">Payback (mo)</th>
                  </tr>
                </thead>
                <tbody>
                  {sensitivity.rows.map((r) => (
                    <tr key={r.airPullReductionPct} className="border-b border-slate-100">
                      <td className="py-2 pr-4 font-semibold text-slate-900">
                        {formatPct(r.airPullReductionPct, 0)}
                      </td>
                      <td className="py-2 pr-4 text-slate-700">{formatCurrency(r.netMonthlyBenefit)}</td>
                      <td className="py-2 pr-4 text-slate-700">{formatMonths(r.paybackMonths)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Section>
      </div>

      <Section title="Inputs & assumptions appendix">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-900">Route basics</div>
            <div className="mt-3 space-y-2 text-sm text-slate-700">
              <div className="flex items-center justify-between gap-6">
                <div>Service days / month</div>
                <div className="font-semibold">{formatNumber(c.effectiveInputs.serviceDaysPerMonth, 0)}</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Stops / day (scheduled)</div>
                <div className="font-semibold">{formatNumber(c.effectiveInputs.stopsPerDayScheduled, 0)}</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Miles / day</div>
                <div className="font-semibold">{formatNumber(c.effectiveInputs.milesPerDay, 0)}</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Route hours / day</div>
                <div className="font-semibold">{formatNumber(c.effectiveInputs.routeHoursPerDay, 1)}</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Baseline air pull rate</div>
                <div className="font-semibold">{formatPct(c.effectiveInputs.baselineAirPullRatePct, 0)}</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <div className="text-xs font-semibold text-slate-900">Cost assumptions</div>
            <div className="mt-3 space-y-2 text-sm text-slate-700">
              <div className="flex items-center justify-between gap-6">
                <div>Effective wage (loaded)</div>
                <div className="font-semibold">{formatCurrency2(c.baseline.effectiveWage)}/hr</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Diesel price</div>
                <div className="font-semibold">{formatCurrency2(c.effectiveInputs.dieselPricePerGallon)}/gal</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Maintenance</div>
                <div className="font-semibold">{formatCurrency2(c.effectiveInputs.maintenanceCostPerMile)}/mile</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Overflow events / month</div>
                <div className="font-semibold">{formatNumber(c.effectiveInputs.overflowEventsPerMonth, 0)}</div>
              </div>
              <div className="flex items-center justify-between gap-6">
                <div>Emergency pickups / month</div>
                <div className="font-semibold">{formatNumber(c.effectiveInputs.emergencyPickupsPerMonth, 0)}</div>
              </div>
            </div>
          </div>
        </div>

        {base.notes?.length ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <div className="text-xs font-semibold text-slate-900">What data did we assume?</div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
              {base.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Section>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
        <div className="font-semibold text-slate-700">Disclaimer</div>
        <div className="mt-2">
          Estimates based on provided inputs and industry benchmarks; actual results depend on operations, routing, driver behavior, container utilization, and adoption of sensor-driven scheduling.
        </div>
      </div>
    </div>
  );
});

function formatCurrency2(n: number) {
  if (!Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(n);
}

