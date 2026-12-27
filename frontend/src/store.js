import { routeRiskLevel } from "./risk.js";

/**
 * Local persistence for trip history and UI settings.
 * History stores the request plus a summary of the real API result (not the
 * full geometry/corridor payload, which would blow the localStorage quota);
 * "View Details" re-runs the plan so weather is always fresh.
 */

const HISTORY_KEY = "spotter.tripHistory.v1";
const SETTINGS_KEY = "spotter.settings.v1";
const HISTORY_CAP = 20;

export const DEFAULT_SETTINGS = {
  defaultSpacing: "auto", // auto | 10 | 25 | 50
  heatmapDefault: true,
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function loadHistory() {
  const items = readJson(HISTORY_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...readJson(SETTINGS_KEY, {}) };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable: settings simply won't persist */
  }
}

function signature(entry) {
  return [
    entry.originQuery.trim().toLowerCase(),
    entry.destinationQuery.trim().toLowerCase(),
    entry.departure,
    entry.loadWeightLb,
    entry.spacing ?? "auto",
  ].join("|");
}

/** Build a history entry from a real plan response and prepend it (deduped). */
export function recordTrip(history, request, plan) {
  const recommended =
    plan.routes.find((r) => r.id === plan.recommended_route_id) || plan.routes[0];
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    originQuery: request.origin,
    destinationQuery: request.destination,
    originName: plan.origin.name,
    destinationName: plan.destination.name,
    departure: plan.departure,
    loadWeightLb: plan.load_weight_lb,
    spacing: request.checkpoint_spacing_miles ?? null,
    routeCount: plan.routes.length,
    recommendedRouteId: recommended?.id ?? null,
    distanceMiles: recommended?.distance_miles ?? null,
    durationSeconds: recommended?.duration_seconds ?? null,
    arrival: recommended?.arrival ?? null,
    averageRisk: recommended?.metrics.average_risk ?? null,
    riskLevel: recommended ? routeRiskLevel(recommended) : 0,
    highMiles: recommended?.metrics.high_miles ?? 0,
    severeMiles: recommended?.metrics.severe_miles ?? 0,
    noTravelMiles: recommended?.metrics.no_travel_miles ?? 0,
  };
  const sig = signature(entry);
  const next = [entry, ...history.filter((h) => signature(h) !== sig)].slice(0, HISTORY_CAP);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota errors; in-memory history still works */
  }
  return next;
}

export function dashboardStats(history) {
  const totalRoutes = history.reduce((sum, h) => sum + (h.routeCount || 0), 0);
  const alerts = history.filter(
    (h) => h.highMiles > 0 || h.severeMiles > 0 || h.noTravelMiles > 0
  ).length;
  const durations = history.map((h) => h.durationSeconds).filter((d) => d != null);
  const avgHours = durations.length
    ? durations.reduce((a, b) => a + b, 0) / durations.length / 3600
    : null;
  return {
    totalRoutes,
    completedTrips: history.length,
    weatherAlerts: alerts,
    avgTravelHours: avgHours,
  };
}
