import { nanoid } from "nanoid";
import type { Customer, Inputs, Preset, RouteAnalysis, RouteType, UiPrefs } from "./types";

export const APP_STORAGE_KEY = "route-savings-analyzer:v1";
export const APP_STATE_VERSION = 1;

export const defaultUiPrefs: UiPrefs = {
  showFormulas: false,
  useIndustryDefaults: true,
  confidence: "medium",
  haulerName: ""
};

export function defaultInputs(): Inputs {
  return {
    customerName: "",
    routeName: "",
    region: "NJ/PA/NY",

    serviceDaysPerMonth: 22,
    stopsPerDayScheduled: 120,
    milesPerDay: 70,
    routeHoursPerDay: 9,
    avgMinutesPerStopOnSite: 2.5,
    avgMinutesDriveTimePerStop: 1.0,
    baselineAirPullRatePct: 20,

    driverBaseWagePerHour: 28,
    laborBurdenPct: 35,
    overtimePctOfHours: 10,
    overtimePremiumMultiplier: 1.5,
    numberOfWorkersOnRoute: 1,

    mpg: 6.0,
    dieselPricePerGallon: 4.0,
    fuelSurchargePct: 0,
    idlingGallonsPerHour: 0.6,

    maintenanceCostPerMile: 0.25,
    truckLeaseOrDepreciationPerMonth: 2500,
    insurancePerTruckPerMonth: 900,
    overheadAllocationPerRoutePerDay: 0,
    fixedCostRealizationPct: 0,

    overflowEventsPerMonth: 2,
    costPerOverflowEvent: 250,
    emergencyPickupsPerMonth: 1,
    costPerEmergencyPickup: 150,

    achievableAirPullReductionPct: 15,
    milesReductionPct: 8,
    overflowReductionPct: 30,
    emergencyPickupReductionPct: 30,
    routeHoursReductionMethod: "stop_time_based",
    hourReductionFactor: 0.6,

    hardwareCostPerUnit: 250,
    monthlySubscriptionPerUnit: 25,
    unitsOnThisRoute: 30,
    installCostPerUnitOneTime: 20,
    contractLengthMonths: 36,
    discountRateAnnualPct: 10
  };
}

export function createCustomer(partial?: Partial<Customer>): Customer {
  return {
    id: nanoid(),
    name: partial?.name ?? "New Customer",
    regionState: partial?.regionState ?? "NJ/PA/NY",
    haulerType: partial?.haulerType ?? "private",
    notes: partial?.notes ?? ""
  };
}

export function createRouteAnalysis({
  customerId,
  routeName,
  routeType,
  mode
}: {
  customerId: string;
  routeName?: string;
  routeType: RouteType;
  mode: "quick" | "detailed";
}): RouteAnalysis {
  const now = new Date().toISOString();
  const inputs = defaultInputs();
  inputs.routeName = routeName ?? "Route 1";
  return {
    id: nanoid(),
    customerId,
    routeName: inputs.routeName,
    routeType,
    mode,
    inputs,
    createdAt: now,
    updatedAt: now
  };
}

export function demoPreset(): Preset {
  const now = new Date().toISOString();
  const customer = createCustomer({
    name: "Demo Customer (Acme Property Mgmt)",
    regionState: "NJ",
    haulerType: "private",
    notes: "Example numbers for a live call. Replace with real inputs."
  });

  const route = createRouteAnalysis({
    customerId: customer.id,
    routeName: "Downtown Front-Load (Demo)",
    routeType: "front_load",
    mode: "quick"
  });

  route.inputs.customerName = customer.name;
  route.inputs.routeName = route.routeName;
  route.inputs.region = "NJ/PA/NY";
  route.inputs.unitsOnThisRoute = 36;
  route.inputs.stopsPerDayScheduled = 140;
  route.inputs.milesPerDay = 78;
  route.inputs.routeHoursPerDay = 9.5;
  route.inputs.baselineAirPullRatePct = 22;
  route.inputs.achievableAirPullReductionPct = 18;
  route.inputs.milesReductionPct = 10;
  route.inputs.overflowEventsPerMonth = 3;
  route.inputs.emergencyPickupsPerMonth = 2;

  return {
    id: nanoid(),
    name: "Demo Customer",
    customer,
    routes: [route],
    ui: { ...defaultUiPrefs, showFormulas: true, confidence: "medium" },
    createdAt: now,
    updatedAt: now
  };
}

