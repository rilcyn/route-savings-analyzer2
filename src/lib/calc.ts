import type {
  BaselineComputed,
  Confidence,
  Financials,
  Inputs,
  ScenarioOutputs,
  ScenarioTrace,
  SensitivityTable,
  UncertaintyBand
} from "./types";

function clamp(n: number, min: number, max: number) {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function nz(n: number | undefined, fallback = 0) {
  return Number.isFinite(n as number) ? (n as number) : fallback;
}

function roundCurrency(n: number) {
  // keep determinism, but avoid float noise in UI
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function confidencePct(confidence: Confidence): number {
  if (confidence === "high") return 0.1;
  if (confidence === "medium") return 0.2;
  return 0.35;
}

export function computeEffectiveInputs(inputs: Inputs): { effective: Inputs; notes: string[] } {
  const notes: string[] = [];
  const effective: Inputs = JSON.parse(JSON.stringify(inputs)) as Inputs;

  if (effective.detailedCsv?.derived) {
    const d = effective.detailedCsv.derived;
    effective.stopsPerDayScheduled = d.stopsPerDayScheduled;
    effective.avgMinutesPerStopOnSite = d.avgMinutesPerStopOnSite;
    effective.baselineAirPullRatePct = d.baselineAirPullRatePct;
    notes.push(`Detailed Mode: applied CSV-derived stops/service time/air pulls from "${effective.detailedCsv.filename}".`);
    notes.push(...(d.notes ?? []));
  }

  // Optional defaults
  effective.fuelSurchargePct = nz(effective.fuelSurchargePct, 0);
  effective.idlingGallonsPerHour = nz(effective.idlingGallonsPerHour, 0.6);
  effective.overheadAllocationPerRoutePerDay = nz(effective.overheadAllocationPerRoutePerDay, 0);
  effective.discountRateAnnualPct = nz(effective.discountRateAnnualPct, 10);

  // Derive route hours if unknown
  if (effective.routeHoursPerDay <= 0) {
    const drive = nz(effective.avgMinutesDriveTimePerStop, 0);
    const derivedHours =
      (effective.stopsPerDayScheduled * (effective.avgMinutesPerStopOnSite + drive)) / 60;
    effective.routeHoursPerDay = derivedHours;
    notes.push("Route hours/day was 0; estimated from stops and minutes per stop (on-site + drive).");
  }

  // Clamp to guardrails
  const before = { ...effective };
  effective.serviceDaysPerMonth = clamp(effective.serviceDaysPerMonth, 1, 31);
  effective.stopsPerDayScheduled = clamp(effective.stopsPerDayScheduled, 1, 5000);
  effective.milesPerDay = clamp(effective.milesPerDay, 0, 2000);
  effective.routeHoursPerDay = clamp(effective.routeHoursPerDay, 0, 24);
  effective.avgMinutesPerStopOnSite = clamp(effective.avgMinutesPerStopOnSite, 0, 180);
  effective.avgMinutesDriveTimePerStop = clamp(nz(effective.avgMinutesDriveTimePerStop, 0), 0, 180);
  effective.baselineAirPullRatePct = clamp(effective.baselineAirPullRatePct, 0, 60);

  effective.driverBaseWagePerHour = clamp(effective.driverBaseWagePerHour, 0, 250);
  effective.laborBurdenPct = clamp(effective.laborBurdenPct, 0, 100);
  effective.overtimePctOfHours = clamp(effective.overtimePctOfHours, 0, 100);
  effective.overtimePremiumMultiplier = clamp(effective.overtimePremiumMultiplier, 1, 3);
  effective.numberOfWorkersOnRoute = clamp(effective.numberOfWorkersOnRoute, 1, 3);

  effective.mpg = clamp(effective.mpg, 1, 25);
  effective.dieselPricePerGallon = clamp(effective.dieselPricePerGallon, 0, 15);
  effective.fuelSurchargePct = clamp(nz(effective.fuelSurchargePct, 0), 0, 100);
  effective.idlingGallonsPerHour = clamp(nz(effective.idlingGallonsPerHour, 0), 0, 5);

  effective.maintenanceCostPerMile = clamp(effective.maintenanceCostPerMile, 0, 5);
  effective.truckLeaseOrDepreciationPerMonth = clamp(effective.truckLeaseOrDepreciationPerMonth, 0, 25000);
  effective.insurancePerTruckPerMonth = clamp(effective.insurancePerTruckPerMonth, 0, 10000);
  effective.overheadAllocationPerRoutePerDay = clamp(nz(effective.overheadAllocationPerRoutePerDay, 0), 0, 5000);
  effective.fixedCostRealizationPct = clamp(effective.fixedCostRealizationPct, 0, 100);

  effective.overflowEventsPerMonth = clamp(effective.overflowEventsPerMonth, 0, 200);
  effective.costPerOverflowEvent = clamp(effective.costPerOverflowEvent, 0, 5000);
  effective.emergencyPickupsPerMonth = clamp(effective.emergencyPickupsPerMonth, 0, 200);
  effective.costPerEmergencyPickup = clamp(effective.costPerEmergencyPickup, 0, 5000);

  effective.achievableAirPullReductionPct = clamp(effective.achievableAirPullReductionPct, 0, 60);
  effective.milesReductionPct = clamp(effective.milesReductionPct, 0, 30);
  effective.overflowReductionPct = clamp(effective.overflowReductionPct, 0, 100);
  effective.emergencyPickupReductionPct = clamp(effective.emergencyPickupReductionPct, 0, 100);
  effective.hourReductionFactor = clamp(effective.hourReductionFactor, 0, 1);

  effective.hardwareCostPerUnit = clamp(effective.hardwareCostPerUnit, 0, 5000);
  effective.monthlySubscriptionPerUnit = clamp(effective.monthlySubscriptionPerUnit, 0, 500);
  effective.unitsOnThisRoute = clamp(effective.unitsOnThisRoute, 1, 50000);
  effective.installCostPerUnitOneTime = clamp(effective.installCostPerUnitOneTime, 0, 1000);
  effective.contractLengthMonths = clamp(effective.contractLengthMonths, 1, 120);
  effective.discountRateAnnualPct = clamp(nz(effective.discountRateAnnualPct, 10), 0, 50);

  const changedKeys = Object.keys(before).filter((k) => {
    const a = (before as any)[k];
    const b = (effective as any)[k];
    return typeof a === "number" && typeof b === "number" && a !== b;
  });
  if (changedKeys.length > 0) {
    notes.push("Some inputs were capped to realistic bounds; review inputs if something looks off.");
  }

  return { effective, notes };
}

export function computeBaseline(inputs: Inputs): BaselineComputed {
  // 1) Fully loaded labor rate
  const loadedWage = inputs.driverBaseWagePerHour * (1 + inputs.laborBurdenPct / 100);
  const overtimeShare = inputs.overtimePctOfHours / 100;
  const effectiveWage =
    loadedWage *
    ((1 - overtimeShare) + overtimeShare * inputs.overtimePremiumMultiplier);
  const routeLaborCostPerDay =
    effectiveWage * inputs.routeHoursPerDay * inputs.numberOfWorkersOnRoute;

  // 2) Fuel cost per day
  const gallonsDriving = inputs.milesPerDay / inputs.mpg;
  const gallonsIdling =
    (inputs.stopsPerDayScheduled * inputs.avgMinutesPerStopOnSite) / 60 *
    nz(inputs.idlingGallonsPerHour, 0);
  const fuelCostPerDayGross =
    (gallonsDriving + gallonsIdling) * inputs.dieselPricePerGallon;
  const netFuelSavingsMultiplier = 1 - nz(inputs.fuelSurchargePct, 0) / 100;

  // 3) Maintenance cost per day
  const maintenanceCostPerDay = inputs.milesPerDay * inputs.maintenanceCostPerMile;

  // 4) Depreciation/lease allocation per day
  const fixedTruckCostPerDay =
    (inputs.truckLeaseOrDepreciationPerMonth + inputs.insurancePerTruckPerMonth) /
    inputs.serviceDaysPerMonth;

  // 5) Overflow + emergency baseline per month
  const overflowCostPerMonth = inputs.overflowEventsPerMonth * inputs.costPerOverflowEvent;
  const emergencyCostPerMonth =
    inputs.emergencyPickupsPerMonth * inputs.costPerEmergencyPickup;

  return {
    loadedWage: roundCurrency(loadedWage),
    effectiveWage: roundCurrency(effectiveWage),
    routeLaborCostPerDay: roundCurrency(routeLaborCostPerDay),
    gallonsDriving: roundCurrency(gallonsDriving),
    gallonsIdling: roundCurrency(gallonsIdling),
    fuelCostPerDayGross: roundCurrency(fuelCostPerDayGross),
    netFuelSavingsMultiplier: roundCurrency(clamp(netFuelSavingsMultiplier, 0, 1)),
    maintenanceCostPerDay: roundCurrency(maintenanceCostPerDay),
    fixedTruckCostPerDay: roundCurrency(fixedTruckCostPerDay),
    overflowCostPerMonth: roundCurrency(overflowCostPerMonth),
    emergencyCostPerMonth: roundCurrency(emergencyCostPerMonth)
  };
}

export function computeProductCosts(inputs: Inputs) {
  const monthlyProductCost = inputs.unitsOnThisRoute * inputs.monthlySubscriptionPerUnit;
  const oneTimeCost =
    inputs.unitsOnThisRoute * (inputs.hardwareCostPerUnit + inputs.installCostPerUnitOneTime);
  return {
    monthlyProductCost: roundCurrency(monthlyProductCost),
    oneTimeCost: roundCurrency(oneTimeCost)
  };
}

export function computeNPV(inputs: Inputs, netMonthlyBenefit: number, oneTimeCost: number): number {
  const dr = nz(inputs.discountRateAnnualPct, 0) / 100;
  const monthlyDiscount = Math.pow(1 + dr, 1 / 12) - 1;
  let npv = -oneTimeCost;
  for (let m = 1; m <= inputs.contractLengthMonths; m++) {
    npv += netMonthlyBenefit / Math.pow(1 + monthlyDiscount, m);
  }
  return roundCurrency(npv);
}

export function computeFinancials(inputs: Inputs, totalSavingsPerMonth: number) {
  const product = computeProductCosts(inputs);
  const netMonthlyBenefit = totalSavingsPerMonth - product.monthlyProductCost;
  const paybackMonths =
    netMonthlyBenefit > 0 ? product.oneTimeCost / netMonthlyBenefit : Number.POSITIVE_INFINITY;
  const annualNetBenefit = netMonthlyBenefit * 12;
  const roiMultiple = product.oneTimeCost > 0 ? annualNetBenefit / product.oneTimeCost : null;
  return {
    product,
    financials: {
      netMonthlyBenefit: roundCurrency(netMonthlyBenefit),
      paybackMonths: Number.isFinite(paybackMonths) ? roundCurrency(paybackMonths) : paybackMonths,
      annualNetBenefit: roundCurrency(annualNetBenefit),
      roiMultiple: roiMultiple === null ? null : roundCurrency(roiMultiple),
      breakEvenDays: Number.POSITIVE_INFINITY
    } satisfies Financials
  };
}

export function computeUncertaintyBand(args: {
  confidence: Confidence;
  totalSavingsPerMonth: number;
  monthlyProductCost: number;
  oneTimeCost: number;
}): UncertaintyBand {
  const pct = confidencePct(args.confidence);
  const s = Math.max(0, args.totalSavingsPerMonth);
  const low = s * (1 - pct);
  const high = s * (1 + pct);
  const netLow = low - args.monthlyProductCost;
  const netHigh = high - args.monthlyProductCost;

  const paybackLow =
    netHigh > 0 ? args.oneTimeCost / netHigh : Number.POSITIVE_INFINITY; // best-case payback
  const paybackHigh =
    netLow > 0 ? args.oneTimeCost / netLow : Number.POSITIVE_INFINITY; // worst-case payback

  return {
    confidence: args.confidence,
    pct,
    totalSavingsPerMonthLow: roundCurrency(low),
    totalSavingsPerMonthHigh: roundCurrency(high),
    netMonthlyBenefitLow: roundCurrency(netLow),
    netMonthlyBenefitHigh: roundCurrency(netHigh),
    paybackMonthsLow: Number.isFinite(paybackLow) ? roundCurrency(paybackLow) : paybackLow,
    paybackMonthsHigh: Number.isFinite(paybackHigh) ? roundCurrency(paybackHigh) : paybackHigh
  };
}

export function computeScenario(
  inputs: Inputs,
  scenario: {
    key: ScenarioOutputs["key"];
    label: string;
    achievableAirPullReductionPct: number;
    milesReductionPct: number;
    overflowReductionPct: number;
    emergencyPickupReductionPct: number;
  },
  confidence: Confidence
): ScenarioOutputs {
  const baseline = computeBaseline(inputs);
  const notes: string[] = [];

  // 6) Savings from stop elimination
  const eliminatedStopsPerDayRaw =
    inputs.stopsPerDayScheduled * (scenario.achievableAirPullReductionPct / 100);
  const maxEliminableStopsPerDay =
    inputs.stopsPerDayScheduled * (inputs.baselineAirPullRatePct / 100);
  const eliminatedStopsPerDayCapped = Math.min(eliminatedStopsPerDayRaw, maxEliminableStopsPerDay);
  if (eliminatedStopsPerDayCapped < eliminatedStopsPerDayRaw - 1e-9) {
    notes.push(
      "Achievable air pull reduction exceeds baseline air pull rate; capped eliminated stops to baseline unnecessary stops."
    );
  }
  const effectiveAirPullReductionPct =
    inputs.stopsPerDayScheduled > 0
      ? (eliminatedStopsPerDayCapped / inputs.stopsPerDayScheduled) * 100
      : 0;

  const hoursSavedPerDayStopBased =
    (eliminatedStopsPerDayCapped * inputs.avgMinutesPerStopOnSite) / 60;

  let hoursSavedPerDay =
    inputs.routeHoursReductionMethod === "proportional"
      ? inputs.routeHoursPerDay *
        (effectiveAirPullReductionPct / 100) *
        inputs.hourReductionFactor
      : hoursSavedPerDayStopBased;

  if (hoursSavedPerDay > inputs.routeHoursPerDay) {
    hoursSavedPerDay = inputs.routeHoursPerDay;
    notes.push("Hours saved was capped to total route hours/day.");
  }
  if (hoursSavedPerDay < 0) hoursSavedPerDay = 0;

  let laborSavingsPerDay =
    hoursSavedPerDay * baseline.effectiveWage * inputs.numberOfWorkersOnRoute;
  if (laborSavingsPerDay > baseline.routeLaborCostPerDay) {
    laborSavingsPerDay = baseline.routeLaborCostPerDay;
    notes.push("Labor savings capped to total route labor cost/day.");
  }
  laborSavingsPerDay = Math.max(0, laborSavingsPerDay);

  // 7) Savings from miles reduction
  const milesSavedPerDay = inputs.milesPerDay * (scenario.milesReductionPct / 100);
  const gallonsSavedDrivingPerDay = milesSavedPerDay / inputs.mpg;
  const fuelSavingsPerDay =
    gallonsSavedDrivingPerDay *
    inputs.dieselPricePerGallon *
    baseline.netFuelSavingsMultiplier;
  const maintenanceSavingsPerDay = milesSavedPerDay * inputs.maintenanceCostPerMile;

  const fixedTruckCostSavingsPerDay =
    baseline.fixedTruckCostPerDay * (inputs.fixedCostRealizationPct / 100);

  // 8) Overflow & emergency reduction
  const overflowSavingsPerMonth =
    baseline.overflowCostPerMonth * (scenario.overflowReductionPct / 100);
  const emergencySavingsPerMonth =
    baseline.emergencyCostPerMonth * (scenario.emergencyPickupReductionPct / 100);

  // 9) Total savings
  const variableSavingsPerDay = laborSavingsPerDay + fuelSavingsPerDay + maintenanceSavingsPerDay;
  const variableSavingsPerMonth = variableSavingsPerDay * inputs.serviceDaysPerMonth;
  const fixedSavingsPerMonth = fixedTruckCostSavingsPerDay * inputs.serviceDaysPerMonth;
  const overheadPenaltyPerMonth =
    nz(inputs.overheadAllocationPerRoutePerDay, 0) * inputs.serviceDaysPerMonth;
  let totalSavingsPerMonth =
    variableSavingsPerMonth + overflowSavingsPerMonth + emergencySavingsPerMonth + fixedSavingsPerMonth - overheadPenaltyPerMonth;
  if (totalSavingsPerMonth < 0) {
    totalSavingsPerMonth = 0;
    notes.push("Total savings computed below $0/month; floored at $0.");
  }

  // 10-12) Product cost, net, ROI, NPV
  const product = computeProductCosts(inputs);
  const netMonthlyBenefit = totalSavingsPerMonth - product.monthlyProductCost;
  const paybackMonths =
    netMonthlyBenefit > 0 ? product.oneTimeCost / netMonthlyBenefit : Number.POSITIVE_INFINITY;
  const annualNetBenefit = netMonthlyBenefit * 12;
  const roiMultiple = product.oneTimeCost > 0 ? annualNetBenefit / product.oneTimeCost : null;
  const breakEvenDays =
    variableSavingsPerDay > 0 ? product.oneTimeCost / variableSavingsPerDay : Number.POSITIVE_INFINITY;

  const npv =
    inputs.contractLengthMonths > 0
      ? computeNPV(inputs, netMonthlyBenefit, product.oneTimeCost)
      : undefined;

  const uncertainty = computeUncertaintyBand({
    confidence,
    totalSavingsPerMonth,
    monthlyProductCost: product.monthlyProductCost,
    oneTimeCost: product.oneTimeCost
  });

  if (netMonthlyBenefit <= 0) {
    notes.push("Net monthly benefit is not positive; payback is not achieved under current assumptions.");
  }

  const trace: ScenarioTrace = {
    eliminatedStopsPerDayRaw: roundCurrency(eliminatedStopsPerDayRaw),
    eliminatedStopsPerDayCapped: roundCurrency(eliminatedStopsPerDayCapped),
    hoursSavedPerDayStopBased: roundCurrency(hoursSavedPerDayStopBased),
    hoursSavedPerDay: roundCurrency(hoursSavedPerDay),
    milesSavedPerDay: roundCurrency(milesSavedPerDay),
    gallonsSavedDrivingPerDay: roundCurrency(gallonsSavedDrivingPerDay),
    fixedTruckCostSavingsPerDay: roundCurrency(fixedTruckCostSavingsPerDay)
  };

  return {
    key: scenario.key,
    label: scenario.label,
    params: {
      achievableAirPullReductionPct: roundCurrency(scenario.achievableAirPullReductionPct),
      milesReductionPct: roundCurrency(scenario.milesReductionPct),
      overflowReductionPct: roundCurrency(scenario.overflowReductionPct),
      emergencyPickupReductionPct: roundCurrency(scenario.emergencyPickupReductionPct)
    },
    baseline,
    trace,
    savings: {
      laborSavingsPerDay: roundCurrency(laborSavingsPerDay),
      fuelSavingsPerDay: roundCurrency(fuelSavingsPerDay),
      maintenanceSavingsPerDay: roundCurrency(maintenanceSavingsPerDay),
      fixedCostSavingsPerDay: roundCurrency(fixedTruckCostSavingsPerDay),
      overflowSavingsPerMonth: roundCurrency(overflowSavingsPerMonth),
      emergencySavingsPerMonth: roundCurrency(emergencySavingsPerMonth),
      overheadPenaltyPerMonth: roundCurrency(overheadPenaltyPerMonth),
      variableSavingsPerDay: roundCurrency(variableSavingsPerDay),
      variableSavingsPerMonth: roundCurrency(variableSavingsPerMonth),
      totalSavingsPerMonth: roundCurrency(totalSavingsPerMonth)
    },
    product,
    financials: {
      netMonthlyBenefit: roundCurrency(netMonthlyBenefit),
      paybackMonths: Number.isFinite(paybackMonths) ? roundCurrency(paybackMonths) : paybackMonths,
      annualNetBenefit: roundCurrency(annualNetBenefit),
      roiMultiple: roiMultiple === null ? null : roundCurrency(roiMultiple),
      breakEvenDays: Number.isFinite(breakEvenDays) ? roundCurrency(breakEvenDays) : breakEvenDays,
      npv
    },
    uncertainty,
    notes
  };
}

export function computeScenarios(inputs: Inputs, confidence: Confidence): ScenarioOutputs[] {
  const cap = (v: number, max: number) => Math.min(max, v);
  const conservative = computeScenario(
    inputs,
    {
      key: "conservative",
      label: "Conservative",
      achievableAirPullReductionPct: inputs.achievableAirPullReductionPct * 0.7,
      milesReductionPct: inputs.milesReductionPct * 0.7,
      overflowReductionPct: inputs.overflowReductionPct * 0.7,
      emergencyPickupReductionPct: inputs.emergencyPickupReductionPct * 0.7
    },
    confidence
  );
  const base = computeScenario(
    inputs,
    {
      key: "base",
      label: "Base",
      achievableAirPullReductionPct: inputs.achievableAirPullReductionPct,
      milesReductionPct: inputs.milesReductionPct,
      overflowReductionPct: inputs.overflowReductionPct,
      emergencyPickupReductionPct: inputs.emergencyPickupReductionPct
    },
    confidence
  );
  const aggressive = computeScenario(
    inputs,
    {
      key: "aggressive",
      label: "Aggressive",
      achievableAirPullReductionPct: cap(inputs.achievableAirPullReductionPct * 1.3, 60),
      milesReductionPct: cap(inputs.milesReductionPct * 1.3, 30),
      overflowReductionPct: cap(inputs.overflowReductionPct * 1.3, 100),
      emergencyPickupReductionPct: cap(inputs.emergencyPickupReductionPct * 1.3, 100)
    },
    confidence
  );
  return [conservative, base, aggressive];
}

export function computeSensitivity(inputs: Inputs, confidence: Confidence): SensitivityTable {
  const pts = [10, 15, 20, 25, 30];
  const rows = pts.map((p) => {
    const s = computeScenario(
      inputs,
      {
        key: "base",
        label: "Base",
        achievableAirPullReductionPct: p,
        milesReductionPct: inputs.milesReductionPct,
        overflowReductionPct: inputs.overflowReductionPct,
        emergencyPickupReductionPct: inputs.emergencyPickupReductionPct
      },
      confidence
    );
    return {
      airPullReductionPct: p,
      totalSavingsPerMonth: s.savings.totalSavingsPerMonth,
      netMonthlyBenefit: s.financials.netMonthlyBenefit,
      paybackMonths: s.financials.paybackMonths
    };
  });
  return { rows };
}

export function computeAll(
  inputs: Inputs,
  confidence: Confidence,
  meta?: { createdAt?: string; updatedAt?: string }
) {
  const { effective, notes } = computeEffectiveInputs(inputs);
  const baseline = computeBaseline(effective);
  const scenarios = computeScenarios(effective, confidence);
  const baseScenario = scenarios.find((s) => s.key === "base") ?? scenarios[1];
  const sensitivity = computeSensitivity(effective, confidence);

  return {
    effectiveInputs: effective,
    baseline,
    baseScenario: {
      ...baseScenario,
      notes: [...notes, ...baseScenario.notes]
    },
    scenarios,
    sensitivity,
    createdAt: meta?.createdAt ?? "",
    updatedAt: meta?.updatedAt ?? ""
  };
}

