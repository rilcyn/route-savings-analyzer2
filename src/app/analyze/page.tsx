"use client";

import Link from "next/link";
import * as React from "react";
import { computeAll } from "@/lib/calc";
import { defaultInputs } from "@/lib/defaults";
import { formatCurrency, formatMonths, formatNumber, formatPct } from "@/lib/format";
import { useAppStore, useActiveRoute } from "@/lib/store";
import type { Confidence, Inputs, RouteAnalysis } from "@/lib/types";
import {
  AccordionSection,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Container,
  Divider,
  FieldLabel,
  NumberField,
  SelectField,
  TextField,
  Toggle
} from "@/components/ui";
import { ScenarioBarChart, SensitivityLineChart } from "@/components/charts";
import { CsvUpload } from "@/components/csv-upload";

function todayLabel() {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "2-digit" }).format(
    new Date()
  );
}

function fieldError(label: string, value: number, min?: number, max?: number) {
  if (!Number.isFinite(value)) return `${label} must be a number.`;
  if (min !== undefined && value < min) return `${label} must be ≥ ${min}.`;
  if (max !== undefined && value > max) return `${label} must be ≤ ${max}.`;
  return undefined;
}

function RollupCard({ routes, confidence }: { routes: RouteAnalysis[]; confidence: Confidence }) {
  const scenarios = React.useMemo(() => {
    return routes.map((r) => {
      const c =
        r.computed ??
        computeAll(r.inputs, confidence, {
          createdAt: r.createdAt,
          updatedAt: r.updatedAt
        });
      return c.baseScenario;
    });
  }, [routes, confidence]);

  if (scenarios.length <= 1) return null;
  const net = scenarios.reduce((sum, s) => sum + s.financials.netMonthlyBenefit, 0);
  const savings = scenarios.reduce((sum, s) => sum + s.savings.totalSavingsPerMonth, 0);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-slate-900">Customer rollup (all routes)</div>
          <div className="mt-1 text-xs text-slate-500">Sums the Base scenario across routes.</div>
        </div>
        <Badge tone={net > 0 ? "good" : "warn"}>{scenarios.length} routes</Badge>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl border border-slate-200 p-3">
          <div className="text-xs text-slate-500">Total savings / mo</div>
          <div className="mt-1 font-bold text-slate-900">{formatCurrency(savings)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 p-3">
          <div className="text-xs text-slate-500">Net benefit / mo</div>
          <div className="mt-1 font-bold text-slate-900">{formatCurrency(net)}</div>
        </div>
      </div>
    </div>
  );
}

export default function AnalyzePage() {
  const { state, dispatch } = useAppStore();
  const route = useActiveRoute();
  const customer = state.customers.find((c) => c.id === state.activeCustomerId) ?? null;

  React.useEffect(() => {
    if (route) return;
    // Ensure there's always an active route (seed has one, but guard just in case).
    const first = state.routes[0];
    if (first) dispatch({ type: "SET_ACTIVE_ROUTE", routeId: first.id });
  }, [route, state.routes, dispatch]);

  const activeRoute = route ?? state.routes[0] ?? null;
  const confidence = state.ui.confidence;

  const computed = React.useMemo(() => {
    if (!activeRoute) return null;
    return (
      activeRoute.computed ??
      computeAll(activeRoute.inputs, confidence, {
        createdAt: activeRoute.createdAt,
        updatedAt: activeRoute.updatedAt
      })
    );
  }, [activeRoute?.id, activeRoute?.inputs, activeRoute?.updatedAt, activeRoute?.computed, confidence]);

  const routesForCustomer = state.activeCustomerId
    ? state.routes.filter((r) => r.customerId === state.activeCustomerId)
    : state.routes;

  const base = computed?.baseScenario ?? null;

  function updateInputs(patch: Partial<Inputs>) {
    if (!activeRoute) return;
    dispatch({ type: "UPDATE_INPUTS", routeId: activeRoute.id, patch });
  }

  function updateRouteMeta(patch: Partial<Pick<RouteAnalysis, "routeName" | "routeType" | "mode">>) {
    if (!activeRoute) return;
    dispatch({ type: "UPDATE_ROUTE_META", routeId: activeRoute.id, patch });
    if (patch.routeName) updateInputs({ routeName: patch.routeName });
  }

  function setIndustryDefaults(on: boolean) {
    dispatch({ type: "SET_UI", patch: { useIndustryDefaults: on } });
    if (!activeRoute) return;
    if (on) {
      const d = defaultInputs();
      updateInputs({
        maintenanceCostPerMile: d.maintenanceCostPerMile,
        truckLeaseOrDepreciationPerMonth: d.truckLeaseOrDepreciationPerMonth,
        insurancePerTruckPerMonth: d.insurancePerTruckPerMonth,
        idlingGallonsPerHour: d.idlingGallonsPerHour
      });
    }
  }

  const lockIndustry = state.ui.useIndustryDefaults;

  const headline = (() => {
    if (!base) return null;
    const band = base.uncertainty;
    const savingsRange = `${formatCurrency(band.totalSavingsPerMonthLow)}–${formatCurrency(band.totalSavingsPerMonthHigh)}`;
    const netRange = `${formatCurrency(band.netMonthlyBenefitLow)}–${formatCurrency(band.netMonthlyBenefitHigh)}`;
    const payback = base.financials.netMonthlyBenefit > 0
      ? `${formatMonths(band.paybackMonthsLow)}–${formatMonths(band.paybackMonthsHigh)}`
      : "No payback under current assumptions";
    return { savingsRange, netRange, payback };
  })();

  const topBar = (
    <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
      <Container className="py-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/" className="text-sm font-extrabold text-slate-900">
              Route Savings Analyzer
            </Link>
            <span className="text-xs text-slate-400">•</span>
            <div className="flex items-center gap-2">
              <div className="text-xs font-semibold text-slate-700">Customer</div>
              <input
                value={customer?.name ?? ""}
                onChange={(e) => {
                  if (!customer) return;
                  dispatch({ type: "UPSERT_CUSTOMER", customer: { ...customer, name: e.target.value } });
                  if (activeRoute) updateInputs({ customerName: e.target.value });
                }}
                className="w-56 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                placeholder="Customer name"
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="text-xs font-semibold text-slate-700">Route</div>
              <SelectField<string>
                value={activeRoute?.id ?? ""}
                onChange={(v) => dispatch({ type: "SET_ACTIVE_ROUTE", routeId: v })}
                options={routesForCustomer.map((r) => ({ value: r.id, label: r.routeName }))}
              />
              <Button
                variant="secondary"
                onClick={() => {
                  if (!state.activeCustomerId) return;
                  dispatch({
                    type: "ADD_ROUTE",
                    customerId: state.activeCustomerId,
                    routeType: activeRoute?.routeType ?? "front_load",
                    mode: activeRoute?.mode ?? "quick"
                  });
                }}
              >
                + Route
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="text-xs font-semibold text-slate-700">Hauler</div>
              <input
                value={state.ui.haulerName}
                onChange={(e) => dispatch({ type: "SET_UI", patch: { haulerName: e.target.value } })}
                className="w-48 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-200"
                placeholder="Your company"
              />
            </div>
            <Badge tone="neutral">{todayLabel()}</Badge>
            <Button
              variant="secondary"
              onClick={() => {
                const name = window.prompt("Preset name", `Preset ${state.presets.length + 1}`);
                if (!name) return;
                dispatch({ type: "SAVE_PRESET", name });
              }}
            >
              Save preset
            </Button>
            <SelectField<string>
              value=""
              onChange={(v) => {
                if (!v) return;
                dispatch({ type: "LOAD_PRESET", presetId: v });
              }}
              options={[{ value: "", label: "Load preset…" }, ...state.presets.map((p) => ({ value: p.id, label: p.name }))]}
            />
            <Button
              variant="ghost"
              onClick={() => activeRoute && dispatch({ type: "RESET_ROUTE_DEFAULTS", routeId: activeRoute.id })}
            >
              Reset defaults
            </Button>
          </div>
        </div>
      </Container>
    </div>
  );

  if (!activeRoute) {
    return (
      <div className="min-h-screen">
        {topBar}
        <Container className="py-10">
          <Card>
            <CardBody>
              <div className="text-sm text-slate-700">No active route. Create one from the landing page.</div>
              <div className="mt-4">
                <Link href="/">
                  <Button>Go to landing</Button>
                </Link>
              </div>
            </CardBody>
          </Card>
        </Container>
      </div>
    );
  }

  const i = activeRoute.inputs;
  const effective = computed?.effectiveInputs ?? i;

  return (
    <div className="min-h-screen">
      {topBar}
      <Container className="py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Inputs */}
          <div className="lg:col-span-5 space-y-4">
            <Card>
              <CardHeader
                title="Inputs"
                subtitle="Every input has a default and formula transparency. Use toggles for live-call speed."
                right={
                  <div className="flex items-center gap-2">
                    <Badge tone={activeRoute.mode === "quick" ? "good" : "neutral"}>
                      {activeRoute.mode === "quick" ? "Quick" : "Detailed"}
                    </Badge>
                    <SelectField<Confidence>
                      value={state.ui.confidence}
                      onChange={(v) => dispatch({ type: "SET_UI", patch: { confidence: v } })}
                      options={[
                        { value: "high", label: "High confidence (±10%)" },
                        { value: "medium", label: "Medium (±20%)" },
                        { value: "low", label: "Low (±35%)" }
                      ]}
                    />
                  </div>
                }
              />
              <CardBody className="space-y-3">
                <Toggle
                  checked={lockIndustry}
                  onChange={setIndustryDefaults}
                  label="Use industry defaults"
                  description="Locks maintenance + fixed truck costs to defaults if you don’t know them on the call."
                />
                <Toggle
                  checked={state.ui.showFormulas}
                  onChange={(v) => dispatch({ type: "SET_UI", patch: { showFormulas: v } })}
                  label="Show formulas"
                  description="Displays the math and intermediate values for credibility."
                />
              </CardBody>
            </Card>

            <AccordionSection title="A) Identification" subtitle="Report-only fields" defaultOpen>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel label="Customer name" tooltip="Used on the report; does not affect calculations." />
                  <TextField value={i.customerName} onChange={(v) => updateInputs({ customerName: v })} placeholder="Customer" />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Route name" tooltip="Used on the report and route selector." />
                  <TextField
                    value={activeRoute.routeName}
                    onChange={(v) => updateRouteMeta({ routeName: v })}
                    placeholder="Route name"
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Region" tooltip='Context only (default "NJ/PA/NY").' />
                  <TextField value={i.region} onChange={(v) => updateInputs({ region: v })} placeholder="NJ/PA/NY" />
                </div>
              </div>
            </AccordionSection>

            <AccordionSection title="B) Route basics (required)" subtitle="Quick Mode core inputs" defaultOpen>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel label="Service days per month" unit="days" tooltip="Typical working days per month for this route." />
                  <NumberField
                    value={i.serviceDaysPerMonth}
                    onChange={(v) => updateInputs({ serviceDaysPerMonth: v })}
                    min={1}
                    error={fieldError("Service days/month", i.serviceDaysPerMonth, 1)}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Stops per day scheduled" unit="stops" tooltip="How many scheduled stops this route attempts per day." />
                  <NumberField
                    value={i.stopsPerDayScheduled}
                    onChange={(v) => updateInputs({ stopsPerDayScheduled: v })}
                    min={1}
                    error={fieldError("Stops/day", i.stopsPerDayScheduled, 1)}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Miles per day" unit="miles" tooltip="Total daily route miles." />
                  <NumberField value={i.milesPerDay} onChange={(v) => updateInputs({ milesPerDay: v })} min={0} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Route hours per day" unit="hours" tooltip="Total daily hours on-route (drive + service). If unknown, set to 0 and provide drive minutes/stop." />
                  <NumberField value={i.routeHoursPerDay} onChange={(v) => updateInputs({ routeHoursPerDay: v })} min={0} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Avg minutes per stop (on-site)" unit="min" tooltip="Time spent servicing a stop (not including drive time)." />
                  <NumberField value={i.avgMinutesPerStopOnSite} onChange={(v) => updateInputs({ avgMinutesPerStopOnSite: v })} min={0} step={0.1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Avg minutes drive time per stop (optional)" unit="min" tooltip="Used only if route hours/day is unknown (0). Helps estimate route hours." />
                  <NumberField
                    value={i.avgMinutesDriveTimePerStop ?? 1.0}
                    onChange={(v) => updateInputs({ avgMinutesDriveTimePerStop: v })}
                    min={0}
                    step={0.1}
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Baseline air pull rate" unit="%" tooltip="Percent of scheduled stops that are unnecessary under the current schedule (0–60%)." />
                  <NumberField
                    value={i.baselineAirPullRatePct}
                    onChange={(v) => updateInputs({ baselineAirPullRatePct: v })}
                    min={0}
                    max={60}
                  />
                </div>
              </div>
            </AccordionSection>

            <AccordionSection title="C) Labor & ops costs" subtitle="Driver wage, burden, overtime, crew size">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel label="Driver base wage" unit="$/hr" tooltip="Base wage (before burden and overtime)." />
                  <NumberField value={i.driverBaseWagePerHour} onChange={(v) => updateInputs({ driverBaseWagePerHour: v })} min={0} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Labor burden" unit="%" tooltip="Payroll tax + benefits (loaded wage = base * (1 + burden))." />
                  <NumberField value={i.laborBurdenPct} onChange={(v) => updateInputs({ laborBurdenPct: v })} min={0} max={100} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Overtime share" unit="%" tooltip="Percent of route hours paid at overtime rate." />
                  <NumberField value={i.overtimePctOfHours} onChange={(v) => updateInputs({ overtimePctOfHours: v })} min={0} max={100} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="OT multiplier" unit="×" tooltip="Overtime premium multiplier (e.g., 1.5×)." />
                  <NumberField value={i.overtimePremiumMultiplier} onChange={(v) => updateInputs({ overtimePremiumMultiplier: v })} min={1} max={3} step={0.1} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Workers on route" unit="people" tooltip="Number of workers whose hours scale with route length (1–3)." />
                  <NumberField value={i.numberOfWorkersOnRoute} onChange={(v) => updateInputs({ numberOfWorkersOnRoute: v })} min={1} max={3} step={1} />
                </div>
              </div>
            </AccordionSection>

            <AccordionSection title="D) Vehicle & fuel" subtitle="MPG, diesel, idling, fuel pass-through">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel label="MPG" unit="miles/gal" tooltip="Average miles per gallon for the route truck." />
                  <NumberField value={i.mpg} onChange={(v) => updateInputs({ mpg: v })} min={1} step={0.1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Diesel price" unit="$/gal" tooltip="Average diesel price (used for fuel savings)." />
                  <NumberField value={i.dieselPricePerGallon} onChange={(v) => updateInputs({ dieselPricePerGallon: v })} min={0} step={0.01} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Fuel surcharge pass-through" unit="%" tooltip="If fuel is passed through to customers, fuel savings to the hauler is reduced (applies to fuel savings only)." />
                  <NumberField value={i.fuelSurchargePct ?? 0} onChange={(v) => updateInputs({ fuelSurchargePct: v })} min={0} max={100} step={1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Idling gallons per hour" unit="gal/hr" tooltip="Optional: fuel burned while idling at stops (based on on-site time)." />
                  <NumberField
                    value={i.idlingGallonsPerHour ?? 0.6}
                    onChange={(v) => updateInputs({ idlingGallonsPerHour: v })}
                    min={0}
                    step={0.1}
                    disabled={lockIndustry}
                  />
                </div>
              </div>
            </AccordionSection>

            <AccordionSection title="E) Maintenance & depreciation" subtitle="Industry defaults available">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel label="Maintenance cost per mile" unit="$/mile" tooltip="Tires, service, wear (variable with miles)." />
                  <NumberField
                    value={i.maintenanceCostPerMile}
                    onChange={(v) => updateInputs({ maintenanceCostPerMile: v })}
                    min={0}
                    step={0.01}
                    disabled={lockIndustry}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Truck lease/depreciation per month" unit="$/mo" tooltip="Fixed monthly truck cost allocation." />
                  <NumberField
                    value={i.truckLeaseOrDepreciationPerMonth}
                    onChange={(v) => updateInputs({ truckLeaseOrDepreciationPerMonth: v })}
                    min={0}
                    step={10}
                    disabled={lockIndustry}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Insurance per truck per month" unit="$/mo" tooltip="Fixed monthly insurance allocation." />
                  <NumberField
                    value={i.insurancePerTruckPerMonth}
                    onChange={(v) => updateInputs({ insurancePerTruckPerMonth: v })}
                    min={0}
                    step={10}
                    disabled={lockIndustry}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Overhead allocation per route per day (optional)" unit="$/day" tooltip="Optional dispatch/admin overhead allocation. Subtracted as a conservative penalty." />
                  <NumberField
                    value={i.overheadAllocationPerRoutePerDay ?? 0}
                    onChange={(v) => updateInputs({ overheadAllocationPerRoutePerDay: v })}
                    min={0}
                    step={5}
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Fixed cost realization" unit="%" tooltip="Default 0%: fixed costs only reduce if a route/truck can be removed. Set >0% if you expect consolidation." />
                  <NumberField value={i.fixedCostRealizationPct} onChange={(v) => updateInputs({ fixedCostRealizationPct: v })} min={0} max={100} step={5} />
                </div>
              </div>
            </AccordionSection>

            <AccordionSection title="F) Overflows & emergencies" subtitle="Optional but recommended">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel label="Overflow events per month" unit="events" tooltip="Baseline overflow events (missed service, cleanup, churn risk proxy)." />
                  <NumberField value={i.overflowEventsPerMonth} onChange={(v) => updateInputs({ overflowEventsPerMonth: v })} min={0} step={1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Cost per overflow event" unit="$" tooltip="Credits, cleanup, churn risk proxy cost per overflow." />
                  <NumberField value={i.costPerOverflowEvent} onChange={(v) => updateInputs({ costPerOverflowEvent: v })} min={0} step={10} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Emergency pickups per month" unit="pickups" tooltip="Baseline emergency pickups (extra dispatch cost)." />
                  <NumberField value={i.emergencyPickupsPerMonth} onChange={(v) => updateInputs({ emergencyPickupsPerMonth: v })} min={0} step={1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Cost per emergency pickup" unit="$" tooltip="Extra dispatch + labor + fuel (proxy) per emergency pickup." />
                  <NumberField value={i.costPerEmergencyPickup} onChange={(v) => updateInputs({ costPerEmergencyPickup: v })} min={0} step={10} />
                </div>
              </div>
            </AccordionSection>

            <AccordionSection title="G) Product impact assumptions" subtitle="What sensors enable">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Achievable air pull reduction" unit="%" tooltip="Percent of scheduled stops eliminated (relative to scheduled stops) (0–60%). Capped to baseline air pulls if higher." />
                  <NumberField value={i.achievableAirPullReductionPct} onChange={(v) => updateInputs({ achievableAirPullReductionPct: v })} min={0} max={60} step={1} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Miles reduction" unit="%" tooltip="Percent reduction in miles due to fewer stops/better routing (0–30%)." />
                  <NumberField value={i.milesReductionPct} onChange={(v) => updateInputs({ milesReductionPct: v })} min={0} max={30} step={1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Overflow reduction" unit="%" tooltip="Percent reduction in overflow events due to right-sizing service." />
                  <NumberField value={i.overflowReductionPct} onChange={(v) => updateInputs({ overflowReductionPct: v })} min={0} max={100} step={1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Emergency pickup reduction" unit="%" tooltip="Percent reduction in emergency pickups due to proactive servicing." />
                  <NumberField value={i.emergencyPickupReductionPct} onChange={(v) => updateInputs({ emergencyPickupReductionPct: v })} min={0} max={100} step={1} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Route hours reduction method" tooltip="Stop-time is simple: hours saved = eliminated stops * minutes/stop. Proportional uses route hours with a factor." />
                  <SelectField<Inputs["routeHoursReductionMethod"]>
                    value={i.routeHoursReductionMethod}
                    onChange={(v) => updateInputs({ routeHoursReductionMethod: v })}
                    options={[
                      { value: "stop_time_based", label: "Stop-time based (default)" },
                      { value: "proportional", label: "Proportional to route hours" }
                    ]}
                  />
                </div>
                {i.routeHoursReductionMethod === "proportional" ? (
                  <div className="space-y-2 md:col-span-2">
                    <FieldLabel label="Hour reduction factor" unit="0–1" tooltip="Eliminating stops doesn’t reduce hours 1:1 due to fixed travel time (default 0.6)." />
                    <NumberField value={i.hourReductionFactor} onChange={(v) => updateInputs({ hourReductionFactor: v })} min={0} max={1} step={0.05} />
                  </div>
                ) : null}
              </div>
            </AccordionSection>

            <AccordionSection title="H) Pricing (ROI / payback)" subtitle="Hardware + subscription per unit">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <FieldLabel label="Hardware cost per unit" unit="$" tooltip="One-time hardware cost per sensor." />
                  <NumberField value={i.hardwareCostPerUnit} onChange={(v) => updateInputs({ hardwareCostPerUnit: v })} min={0} step={10} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Install cost per unit (one-time)" unit="$" tooltip="Truck roll/installation cost per unit." />
                  <NumberField value={i.installCostPerUnitOneTime} onChange={(v) => updateInputs({ installCostPerUnitOneTime: v })} min={0} step={5} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Monthly subscription per unit" unit="$/mo" tooltip="Recurring software subscription per unit." />
                  <NumberField value={i.monthlySubscriptionPerUnit} onChange={(v) => updateInputs({ monthlySubscriptionPerUnit: v })} min={0} step={1} />
                </div>
                <div className="space-y-2">
                  <FieldLabel label="Units on this route" unit="units" tooltip="How many containers/units get sensors on this route." />
                  <NumberField value={i.unitsOnThisRoute} onChange={(v) => updateInputs({ unitsOnThisRoute: v })} min={1} step={1} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Contract length" unit="months" tooltip="Used for optional NPV calculation." />
                  <NumberField value={i.contractLengthMonths} onChange={(v) => updateInputs({ contractLengthMonths: v })} min={1} step={1} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <FieldLabel label="Discount rate (annual, optional)" unit="%" tooltip="Used for NPV. Default 10%." />
                  <NumberField value={i.discountRateAnnualPct ?? 10} onChange={(v) => updateInputs({ discountRateAnnualPct: v })} min={0} max={50} step={1} />
                </div>
              </div>
            </AccordionSection>

            {activeRoute.mode === "detailed" ? (
              <AccordionSection title="I) Detailed Mode CSV" subtitle="Optional stop-level upload">
                <CsvUpload
                  serviceDaysPerMonth={i.serviceDaysPerMonth}
                  fallbackAvgMinutesPerStopOnSite={i.avgMinutesPerStopOnSite}
                  value={i.detailedCsv}
                  onChange={(v) => updateInputs({ detailedCsv: v })}
                />
              </AccordionSection>
            ) : null}
          </div>

          {/* Right: Results */}
          <div className="lg:col-span-7 space-y-4">
            <RollupCard routes={routesForCustomer} confidence={confidence} />

            <Card>
              <CardHeader
                title="Results summary (Base scenario)"
                subtitle="Includes uncertainty band based on your confidence setting."
                right={
                  <div className="flex items-center gap-2">
                    <Link href={`/report?routeId=${activeRoute.id}`} className="no-print">
                      <Button disabled={!computed}>Generate report</Button>
                    </Link>
                  </div>
                }
              />
              <CardBody>
                {base && headline ? (
                  <>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="text-xs text-slate-500">Total savings / month</div>
                        <div className="mt-1 text-2xl font-extrabold text-slate-900">
                          {headline.savingsRange}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="text-xs text-slate-500">Net benefit / month</div>
                        <div className="mt-1 text-2xl font-extrabold text-slate-900">
                          {headline.netRange}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="text-xs text-slate-500">Payback</div>
                        <div className="mt-1 text-2xl font-extrabold text-slate-900">
                          {headline.payback}
                        </div>
                      </div>
                    </div>

                    {base.financials.netMonthlyBenefit <= 0 ? (
                      <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                        <div className="font-semibold">No payback under current assumptions.</div>
                        <div className="mt-2 text-xs text-amber-800">
                          Product cost is {formatCurrency(base.product.monthlyProductCost)}/mo. Try increasing air pull reduction,
                          miles reduction, overflow/emergency reduction, or adjusting units/pricing.
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="text-xs font-semibold text-slate-900">Savings breakdown (monthly)</div>
                        <div className="mt-3 space-y-2 text-sm">
                          <Row label="Labor" value={formatCurrency(base.savings.laborSavingsPerDay * effective.serviceDaysPerMonth)} />
                          <Row label="Fuel" value={formatCurrency(base.savings.fuelSavingsPerDay * effective.serviceDaysPerMonth)} />
                          <Row label="Maintenance" value={formatCurrency(base.savings.maintenanceSavingsPerDay * effective.serviceDaysPerMonth)} />
                          <Row label="Overflow" value={formatCurrency(base.savings.overflowSavingsPerMonth)} />
                          <Row label="Emergency" value={formatCurrency(base.savings.emergencySavingsPerMonth)} />
                          <Row label="Fixed (realized)" value={formatCurrency(base.savings.fixedCostSavingsPerDay * effective.serviceDaysPerMonth)} />
                          {base.savings.overheadPenaltyPerMonth > 0 ? (
                            <Row label="Overhead penalty" value={`–${formatCurrency(base.savings.overheadPenaltyPerMonth)}`} />
                          ) : null}
                          <Divider className="my-2" />
                          <Row label="Total savings / mo" value={formatCurrency(base.savings.totalSavingsPerMonth)} strong />
                          <Row label="Monthly product cost" value={`–${formatCurrency(base.product.monthlyProductCost)}`} />
                          <Row label="Net benefit / mo" value={formatCurrency(base.financials.netMonthlyBenefit)} strong />
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 p-4">
                        <div className="text-xs font-semibold text-slate-900">Assumptions used</div>
                        <div className="mt-3 space-y-2 text-sm text-slate-700">
                          <Row label="Baseline air pull rate" value={formatPct(effective.baselineAirPullRatePct, 0)} />
                          <Row label="Achievable air pull reduction" value={formatPct(base.params.achievableAirPullReductionPct, 0)} />
                          <Row label="Miles reduction" value={formatPct(base.params.milesReductionPct, 0)} />
                          <Row label="Effective wage (loaded)" value={`${formatCurrency(computed?.baseline.effectiveWage ?? 0)}/hr`} />
                          <Row label="Diesel price" value={`${formatCurrency(i.dieselPricePerGallon)}/gal`} />
                          <Row label="Units on route" value={formatNumber(i.unitsOnThisRoute, 0)} />
                        </div>
                        {base.notes?.length ? (
                          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <div className="text-[11px] font-semibold text-slate-900">What data did we assume?</div>
                            <ul className="mt-2 list-disc space-y-1 pl-5 text-[11px] text-slate-600">
                              {base.notes.slice(0, 6).map((n, idx) => (
                                <li key={idx}>{n}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-sm text-slate-600">Calculating…</div>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Scenarios" subtitle="Conservative/Base/Aggressive presets" />
              <CardBody>
                {computed ? <ScenarioBarChart scenarios={computed.scenarios} /> : null}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Sensitivity" subtitle="Net benefit vs air pull reduction (10–30%)" />
              <CardBody>
                {computed ? (
                  <>
                    <SensitivityLineChart sensitivity={computed.sensitivity} />
                    <div className="mt-4 overflow-x-auto">
                      <table className="min-w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 pr-4">Air pull reduction</th>
                            <th className="py-2 pr-4">Net benefit / mo</th>
                            <th className="py-2 pr-4">Payback (mo)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {computed.sensitivity.rows.map((r) => (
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
                  </>
                ) : null}
              </CardBody>
            </Card>

            {state.ui.showFormulas && computed && base ? (
              <Card>
                <CardHeader title="Formulas (transparent math)" subtitle="Key equations and intermediate values used in this analysis." />
                <CardBody>
                  <div className="space-y-4 text-sm text-slate-700">
                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="text-xs font-semibold text-slate-900">1) Fully loaded labor rate</div>
                      <div className="mt-2 text-xs text-slate-600">
                        loadedWage = baseWage × (1 + burden)
                        <br />
                        effectiveWage = loadedWage × [(1-OT%) + OT%×OTmult]
                        <br />
                        routeLaborCost/day = effectiveWage × routeHours/day × workers
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <Row label="Loaded wage" value={`${formatCurrency(computed.baseline.loadedWage)}/hr`} />
                        <Row label="Effective wage" value={`${formatCurrency(computed.baseline.effectiveWage)}/hr`} />
                        <Row label="Route labor cost/day" value={formatCurrency(computed.baseline.routeLaborCostPerDay)} />
                        <Row label="Hours saved/day" value={formatNumber(base.trace.hoursSavedPerDay, 2)} />
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="text-xs font-semibold text-slate-900">6) Stop elimination → labor savings</div>
                      <div className="mt-2 text-xs text-slate-600">
                        eliminatedStops/day = stops/day × airPullReduction%
                        <br />
                        hoursSaved/day = eliminatedStops/day × minutes/stop ÷ 60 (or proportional method)
                        <br />
                        laborSavings/day = hoursSaved/day × effectiveWage × workers (capped)
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <Row label="Eliminated stops/day (raw)" value={formatNumber(base.trace.eliminatedStopsPerDayRaw, 2)} />
                        <Row label="Eliminated stops/day (capped)" value={formatNumber(base.trace.eliminatedStopsPerDayCapped, 2)} />
                        <Row label="Hours saved/day" value={formatNumber(base.trace.hoursSavedPerDay, 2)} />
                        <Row label="Labor savings/day" value={formatCurrency(base.savings.laborSavingsPerDay)} />
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4">
                      <div className="text-xs font-semibold text-slate-900">7) Miles reduction → fuel + maintenance</div>
                      <div className="mt-2 text-xs text-slate-600">
                        milesSaved/day = miles/day × milesReduction%
                        <br />
                        fuelSavings/day = (milesSaved/day ÷ mpg) × dieselPrice × (1 - fuelSurcharge%)
                        <br />
                        maintenanceSavings/day = milesSaved/day × maintenance$/mile
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <Row label="Miles saved/day" value={formatNumber(base.trace.milesSavedPerDay, 2)} />
                        <Row label="Fuel savings/day" value={formatCurrency(base.savings.fuelSavingsPerDay)} />
                        <Row label="Maintenance savings/day" value={formatCurrency(base.savings.maintenanceSavingsPerDay)} />
                        <Row label="Fuel pass-through" value={formatPct(i.fuelSurchargePct ?? 0, 0)} />
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            ) : null}
          </div>
        </div>
      </Container>
    </div>
  );
}

function Row({
  label,
  value,
  strong
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-6">
      <div className="text-slate-600">{label}</div>
      <div className={strong ? "font-extrabold text-slate-900" : "font-semibold text-slate-900"}>
        {value}
      </div>
    </div>
  );
}

