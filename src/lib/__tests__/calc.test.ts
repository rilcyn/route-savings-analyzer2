import { describe, expect, it } from "vitest";
import { defaultInputs } from "@/lib/defaults";
import { computeBaseline, computeScenario } from "@/lib/calc";

describe("calc.ts equations", () => {
  it("computes baseline labor, fuel, maintenance, fixed costs", () => {
    const inputs = defaultInputs();
    const b = computeBaseline(inputs);

    expect(b.loadedWage).toBeCloseTo(37.8, 2);
    expect(b.effectiveWage).toBeCloseTo(39.69, 2);
    expect(b.routeLaborCostPerDay).toBeCloseTo(357.21, 2);

    expect(b.gallonsDriving).toBeCloseTo(11.67, 2);
    expect(b.gallonsIdling).toBeCloseTo(3.0, 2);
    expect(b.fuelCostPerDayGross).toBeCloseTo(58.67, 2);
    expect(b.netFuelSavingsMultiplier).toBeCloseTo(1.0, 2);

    expect(b.maintenanceCostPerDay).toBeCloseTo(17.5, 2);
    expect(b.fixedTruckCostPerDay).toBeCloseTo(154.55, 2);

    expect(b.overflowCostPerMonth).toBeCloseTo(500, 2);
    expect(b.emergencyCostPerMonth).toBeCloseTo(150, 2);
  });

  it("computes base scenario savings and ROI", () => {
    const inputs = defaultInputs();
    const s = computeScenario(
      inputs,
      {
        key: "base",
        label: "Base",
        achievableAirPullReductionPct: inputs.achievableAirPullReductionPct,
        milesReductionPct: inputs.milesReductionPct,
        overflowReductionPct: inputs.overflowReductionPct,
        emergencyPickupReductionPct: inputs.emergencyPickupReductionPct
      },
      "medium"
    );

    expect(s.trace.eliminatedStopsPerDayCapped).toBeCloseTo(18, 2);
    expect(s.trace.hoursSavedPerDay).toBeCloseTo(0.75, 2);

    expect(s.savings.laborSavingsPerDay).toBeCloseTo(29.77, 2);
    expect(s.savings.fuelSavingsPerDay).toBeCloseTo(3.73, 2);
    expect(s.savings.maintenanceSavingsPerDay).toBeCloseTo(1.4, 2);
    expect(s.savings.variableSavingsPerMonth).toBeCloseTo(767.8, 1);

    expect(s.savings.overflowSavingsPerMonth).toBeCloseTo(150, 2);
    expect(s.savings.emergencySavingsPerMonth).toBeCloseTo(45, 2);
    expect(s.savings.totalSavingsPerMonth).toBeCloseTo(962.8, 1);

    expect(s.product.monthlyProductCost).toBeCloseTo(750, 2);
    expect(s.financials.netMonthlyBenefit).toBeCloseTo(212.8, 1);
    expect(s.product.oneTimeCost).toBeCloseTo(8100, 2);
    expect(s.financials.paybackMonths).toBeCloseTo(38.07, 1);
    expect(s.financials.breakEvenDays).toBeCloseTo(232.1, 1);
  });
});

