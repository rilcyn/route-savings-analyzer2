import { APP_STATE_VERSION, APP_STORAGE_KEY, demoPreset, defaultUiPrefs } from "./defaults";
import type { AppState } from "./types";

export function loadState(): AppState {
  if (typeof window === "undefined") {
    return emptyState();
  }
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== "object") return seedState();
    if (parsed.version !== APP_STATE_VERSION) {
      // v1: no migrations yet; fall back to seeded state
      return seedState();
    }
    const s = parsed as AppState;
    return {
      ...seedState(),
      ...s,
      ui: { ...defaultUiPrefs, ...(s.ui ?? {}) }
    };
  } catch {
    return seedState();
  }
}

export function saveState(state: AppState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota/write errors
  }
}

export function emptyState(): AppState {
  return {
    version: APP_STATE_VERSION,
    customers: [],
    routes: [],
    activeCustomerId: null,
    activeRouteId: null,
    presets: [],
    ui: defaultUiPrefs
  };
}

export function seedState(): AppState {
  const preset = demoPreset();
  return {
    version: APP_STATE_VERSION,
    customers: [preset.customer],
    routes: preset.routes,
    activeCustomerId: preset.customer.id,
    activeRouteId: preset.routes[0]?.id ?? null,
    presets: [preset],
    ui: preset.ui
  };
}

