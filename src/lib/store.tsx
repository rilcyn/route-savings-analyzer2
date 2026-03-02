"use client";

import * as React from "react";
import { nanoid } from "nanoid";
import type { AppState, Confidence, Customer, Inputs, Mode, Preset, RouteAnalysis, RouteType, UiPrefs } from "./types";
import { createCustomer, createRouteAnalysis, defaultInputs } from "./defaults";
import { loadState, saveState } from "./storage";

type Action =
  | { type: "INIT"; state: AppState }
  | { type: "SET_ACTIVE_ROUTE"; routeId: string }
  | { type: "SET_ACTIVE_CUSTOMER"; customerId: string }
  | { type: "UPSERT_CUSTOMER"; customer: Customer }
  | { type: "UPDATE_ROUTE_META"; routeId: string; patch: Partial<Pick<RouteAnalysis, "routeName" | "routeType" | "mode">> }
  | { type: "UPDATE_INPUTS"; routeId: string; patch: Partial<Inputs> }
  | { type: "SET_COMPUTED"; routeId: string; computed: RouteAnalysis["computed"] }
  | { type: "SET_UI"; patch: Partial<UiPrefs> }
  | { type: "ADD_ROUTE"; customerId: string; routeType: RouteType; mode: Mode }
  | { type: "DELETE_ROUTE"; routeId: string }
  | { type: "RESET_ROUTE_DEFAULTS"; routeId: string }
  | { type: "SAVE_PRESET"; name: string }
  | { type: "LOAD_PRESET"; presetId: string };

function updateRoute(routes: RouteAnalysis[], routeId: string, updater: (r: RouteAnalysis) => RouteAnalysis) {
  return routes.map((r) => (r.id === routeId ? updater(r) : r));
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "INIT":
      return action.state;
    case "SET_ACTIVE_ROUTE":
      return { ...state, activeRouteId: action.routeId };
    case "SET_ACTIVE_CUSTOMER":
      return { ...state, activeCustomerId: action.customerId };
    case "UPSERT_CUSTOMER": {
      const exists = state.customers.some((c) => c.id === action.customer.id);
      const customers = exists
        ? state.customers.map((c) => (c.id === action.customer.id ? action.customer : c))
        : [action.customer, ...state.customers];
      return {
        ...state,
        customers,
        activeCustomerId: action.customer.id
      };
    }
    case "UPDATE_ROUTE_META": {
      const now = new Date().toISOString();
      return {
        ...state,
        routes: updateRoute(state.routes, action.routeId, (r) => ({
          ...r,
          ...action.patch,
          updatedAt: now
        }))
      };
    }
    case "UPDATE_INPUTS": {
      const now = new Date().toISOString();
      return {
        ...state,
        routes: updateRoute(state.routes, action.routeId, (r) => ({
          ...r,
          inputs: { ...r.inputs, ...action.patch },
          updatedAt: now
        }))
      };
    }
    case "SET_COMPUTED": {
      return {
        ...state,
        routes: updateRoute(state.routes, action.routeId, (r) => ({
          ...r,
          computed: action.computed
        }))
      };
    }
    case "SET_UI":
      return { ...state, ui: { ...state.ui, ...action.patch } };
    case "ADD_ROUTE": {
      const customer = state.customers.find((c) => c.id === action.customerId);
      const route = createRouteAnalysis({
        customerId: action.customerId,
        routeType: action.routeType,
        mode: action.mode,
        routeName: `Route ${state.routes.filter((r) => r.customerId === action.customerId).length + 1}`
      });
      if (customer) {
        route.inputs.customerName = customer.name;
        route.inputs.region = customer.regionState;
        route.inputs.routeName = route.routeName;
      }
      return {
        ...state,
        routes: [...state.routes, route],
        activeCustomerId: action.customerId,
        activeRouteId: route.id
      };
    }
    case "DELETE_ROUTE": {
      const routes = state.routes.filter((r) => r.id !== action.routeId);
      const activeRouteId =
        state.activeRouteId === action.routeId ? (routes[0]?.id ?? null) : state.activeRouteId;
      const activeCustomerId =
        activeRouteId ? routes.find((r) => r.id === activeRouteId)?.customerId ?? state.activeCustomerId : state.activeCustomerId;
      return { ...state, routes, activeRouteId, activeCustomerId };
    }
    case "RESET_ROUTE_DEFAULTS": {
      const now = new Date().toISOString();
      return {
        ...state,
        routes: updateRoute(state.routes, action.routeId, (r) => ({
          ...r,
          inputs: { ...defaultInputs(), customerName: r.inputs.customerName, routeName: r.routeName, region: r.inputs.region },
          updatedAt: now
        }))
      };
    }
    case "SAVE_PRESET": {
      const now = new Date().toISOString();
      const customer =
        state.customers.find((c) => c.id === state.activeCustomerId) ?? createCustomer({ name: "Customer" });
      const routes = state.routes.filter((r) => r.customerId === customer.id);
      const preset: Preset = {
        id: nanoid(),
        name: action.name.trim() || `Preset ${state.presets.length + 1}`,
        customer,
        routes,
        ui: state.ui,
        createdAt: now,
        updatedAt: now
      };
      return { ...state, presets: [preset, ...state.presets] };
    }
    case "LOAD_PRESET": {
      const p = state.presets.find((x) => x.id === action.presetId);
      if (!p) return state;
      return {
        ...state,
        customers: [p.customer],
        routes: p.routes,
        activeCustomerId: p.customer.id,
        activeRouteId: p.routes[0]?.id ?? null,
        ui: p.ui
      };
    }
    default:
      return state;
  }
}

const StoreContext = React.createContext<{
  state: AppState;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = React.useReducer(reducer, undefined as unknown as AppState, () =>
    loadState()
  );

  React.useEffect(() => {
    saveState(state);
  }, [state]);

  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
}

export function useAppStore() {
  const ctx = React.useContext(StoreContext);
  if (!ctx) throw new Error("AppStoreProvider missing");
  return ctx;
}

export function useActiveRoute(): RouteAnalysis | null {
  const { state } = useAppStore();
  return state.activeRouteId ? state.routes.find((r) => r.id === state.activeRouteId) ?? null : null;
}

export function useActiveCustomerName(): string {
  const { state } = useAppStore();
  const c = state.customers.find((x) => x.id === state.activeCustomerId);
  return c?.name ?? "";
}

export function useConfidenceBandPct(confidence: Confidence): number {
  if (confidence === "high") return 0.1;
  if (confidence === "medium") return 0.2;
  return 0.35;
}

