export const RISK_COLORS = {
  0: "#9e9e9e", // Unknown
  1: "#2e9e4f", // Low
  2: "#f2a007", // Moderate
  3: "#ef6c00", // High
  4: "#d32f2f", // Severe
  5: "#6a1b9a", // No Travel
};

export const RISK_BG = {
  0: "#eeeeee",
  1: "#e3f4e5",
  2: "#fdf0d3",
  3: "#fde8d7",
  4: "#fbdede",
  5: "#efe0f5",
};

export const RISK_LABELS = {
  0: "Unknown",
  1: "Low",
  2: "Moderate",
  3: "High",
  4: "Severe",
  5: "No Travel",
};

// Route identity colours, matching the reference UI (green / blue / slate).
export const ROUTE_COLORS = ["#22a447", "#2563eb", "#7c8aa0"];

export function routeColor(route) {
  return ROUTE_COLORS[(route.id - 1) % ROUTE_COLORS.length];
}

/**
 * Headline risk for a route card: the worst category that actually occurs
 * on the route (any segment miles in that category). Average risk is shown
 * separately, so a short severe stretch is never hidden by a good average.
 */
export function routeRiskLevel(route) {
  const m = route.metrics;
  if (m.no_travel_miles > 0) return 5;
  if (m.severe_miles > 0) return 4;
  if (m.high_miles > 0) return 3;
  if (m.moderate_miles > 0) return 2;
  if (m.low_miles > 0) return 1;
  return 0;
}

export function formatDuration(seconds) {
  if (seconds == null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (m === 60) return `${h + 1}h 0m`;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatShortDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
