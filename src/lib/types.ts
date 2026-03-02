export type HaulerType = "municipal" | "private";
export type RouteType = "front_load" | "roll_off" | "mixed";
export type Mode = "quick" | "detailed";
export type Confidence = "high" | "medium" | "low";
export type RouteHoursReductionMethod = "stop_time_based" | "proportional";

export interface Customer {
  id: string;
  name: string;
  regionState: string;
  haulerType: HaulerType;
  notes?: string;
}

export interface StopRow {
  stop_id: string;
  stop_name?: string;
  lat?: number;
  lon?: number;
  scheduled_pickups_per_week: number;
  avg_service_minutes?: number;
  baseline_needed_pickup_rate_pct: number; // 0-100
}

export interface DetailedDerived {
  scheduledPickupsPerDay: number;
  stopsPerDayScheduled: number;
  avgMinutesPerStopOnSite: number;
  baselineAirPullRatePct: number; // 0-100
  notes: string[];
}

export interface DetailedCsvData {
  stops: StopRow[];
  derived: DetailedDerived;
  filename: string;
}

export interface Inputs {
  // A) Identification
  customerName: string;
  routeName: string;
  region: string;

  // B) Route Basics
  serviceDaysPerMonth: number;
  stopsPerDayScheduled: number;
  milesPerDay: number;
  routeHoursPerDay: number;
  avgMinutesPerStopOnSite: number;
  avgMinutesDriveTimePerStop?: number;
  baselineAirPullRatePct: number;

  // C) Labor & Ops Costs
  driverBaseWagePerHour: number;
  laborBurdenPct: number;
  overtimePctOfHours: number;
  overtimePremiumMultiplier: number;
  numberOfWorkersOnRoute: number;

  // D) Vehicle & Fuel
  mpg: number;
  dieselPricePerGallon: number;
  fuelSurchargePct?: number;
  idlingGallonsPerHour?: number;

  // E) Maintenance & Depreciation
  maintenanceCostPerMile: number;
  truckLeaseOrDepreciationPerMonth: number;
  insurancePerTruckPerMonth: number;
  overheadAllocationPerRoutePerDay?: number;
  fixedCostRealizationPct: number;

  // F) Overflow & Emergencies
  overflowEventsPerMonth: number;
  costPerOverflowEvent: number;
  emergencyPickupsPerMonth: number;
  costPerEmergencyPickup: number;

  // G) Product Impact Assumptions
  achievableAirPullReductionPct: number;
  milesReductionPct: number;
  overflowReductionPct: number;
  emergencyPickupReductionPct: number;
  routeHoursReductionMethod: RouteHoursReductionMethod;
  hourReductionFactor: number;

  // H) Pricing
  hardwareCostPerUnit: number;
  monthlySubscriptionPerUnit: number;
  unitsOnThisRoute: number;
  installCostPerUnitOneTime: number;
  contractLengthMonths: number;
  discountRateAnnualPct?: number;

  // Optional detailed data
  detailedCsv?: DetailedCsvData;
}

export interface BaselineComputed {
  loadedWage: number;
  effectiveWage: number;
  routeLaborCostPerDay: number;

  gallonsDriving: number;
  gallonsIdling: number;
  fuelCostPerDayGross: number;
  netFuelSavingsMultiplier: number;

  maintenanceCostPerDay: number;
  fixedTruckCostPerDay: number;

  overflowCostPerMonth: number;
  emergencyCostPerMonth: number;
}

export interface SavingsBreakdown {
  laborSavingsPerDay: number;
  fuelSavingsPerDay: number;
  maintenanceSavingsPerDay: number;
  fixedCostSavingsPerDay: number;
  overflowSavingsPerMonth: number;
  emergencySavingsPerMonth: number;
  overheadPenaltyPerMonth: number;

  variableSavingsPerDay: number;
  variableSavingsPerMonth: number;
  totalSavingsPerMonth: number;
}

export interface ProductCosts {
  monthlyProductCost: number;
  oneTimeCost: number;
}

export interface Financials {
  netMonthlyBenefit: number;
  paybackMonths: number; // Infinity if not positive
  annualNetBenefit: number;
  roiMultiple: number | null;
  breakEvenDays: number;
  npv?: number;
}

export interface ScenarioTrace {
  eliminatedStopsPerDayRaw: number;
  eliminatedStopsPerDayCapped: number;
  hoursSavedPerDayStopBased: number;
  hoursSavedPerDay: number;
  milesSavedPerDay: number;
  gallonsSavedDrivingPerDay: number;
  fixedTruckCostSavingsPerDay: number;
}

export interface ScenarioOutputs {
  key: "conservative" | "base" | "aggressive";
  label: string;
  params: {
    achievableAirPullReductionPct: number;
    milesReductionPct: number;
    overflowReductionPct: number;
    emergencyPickupReductionPct: number;
  };
  baseline: BaselineComputed;
  trace: ScenarioTrace;
  savings: SavingsBreakdown;
  product: ProductCosts;
  financials: Financials;
  uncertainty: UncertaintyBand;
  notes: string[];
}

export interface UncertaintyBand {
  confidence: Confidence;
  pct: number;
  totalSavingsPerMonthLow: number;
  totalSavingsPerMonthHigh: number;
  netMonthlyBenefitLow: number;
  netMonthlyBenefitHigh: number;
  paybackMonthsLow: number;
  paybackMonthsHigh: number;
}

export interface SensitivityRow {
  airPullReductionPct: number;
  totalSavingsPerMonth: number;
  netMonthlyBenefit: number;
  paybackMonths: number;
}

export interface SensitivityTable {
  rows: SensitivityRow[];
}

export interface ComputedOutputs {
  effectiveInputs: Inputs;
  baseline: BaselineComputed;
  baseScenario: ScenarioOutputs;
  scenarios: ScenarioOutputs[];
  sensitivity: SensitivityTable;
  createdAt: string;
  updatedAt: string;
}

export interface RouteAnalysis {
  id: string;
  customerId: string;
  routeName: string;
  routeType: RouteType;
  mode: Mode;
  inputs: Inputs;
  computed?: ComputedOutputs;
  createdAt: string;
  updatedAt: string;
}

export interface Preset {
  id: string;
  name: string;
  customer: Customer;
  routes: RouteAnalysis[];
  ui: UiPrefs;
  createdAt: string;
  updatedAt: string;
}

export interface UiPrefs {
  showFormulas: boolean;
  useIndustryDefaults: boolean;
  confidence: Confidence;
  haulerName: string;
}

export interface AppState {
  customers: Customer[];
  routes: RouteAnalysis[];
  activeCustomerId: string | null;
  activeRouteId: string | null;
  presets: Preset[];
  ui: UiPrefs;
  version: number;
}

