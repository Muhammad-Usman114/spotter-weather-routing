import { useMemo } from "react";
import {
  Box,
  FormControlLabel,
  Paper,
  Slider,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AirIcon from "@mui/icons-material/Air";
import WaterDropOutlinedIcon from "@mui/icons-material/WaterDropOutlined";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import MapView from "./MapView.jsx";
import { EmptyState, PageHeader, RiskChip, RiskGradientLegend } from "./ui.jsx";
import { RISK_COLORS, formatDateTime } from "../risk.js";

export default function WeatherMapView({
  plan,
  selectedRouteId,
  onSelectRoute,
  heatHour,
  onHeatHour,
  showHeat,
  onShowHeat,
  loading,
  onPlanRoute,
}) {
  const summary = useMemo(() => {
    if (!plan?.corridor?.length) return null;
    const mid = plan.corridor[Math.floor(plan.corridor.length / 2)];
    const hour = mid.hourly[heatHour];
    const levels = plan.corridor
      .map((p) => p.hourly[heatHour]?.risk_level ?? 0)
      .filter((l) => l > 0);
    const worst = levels.length ? Math.max(...levels) : 0;
    return { mid, hour, worst };
  }, [plan, heatHour]);

  const heatTime = plan?.corridor?.[0]?.hourly?.[heatHour]?.time;
  const selectedRoute = plan?.routes.find((r) => r.id === selectedRouteId);

  return (
    <Box>
      <PageHeader title="Weather Map" subtitle="View weather conditions along your route" />

      {!plan && (
        <EmptyState
          title={loading ? "Loading weather…" : "No route planned yet"}
          message="Plan a route first and its corridor weather heatmap will appear here."
          actionLabel={loading ? undefined : "Plan a Route"}
          onAction={onPlanRoute}
        />
      )}

      {plan && (
        <Stack spacing={2}>
          <Paper elevation={1} sx={{ px: 3, py: 2, borderRadius: "16px" }}>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 210 }}>
                <AccessTimeIcon color="primary" fontSize="small" />
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  +{heatHour}h
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {heatTime ? formatDateTime(heatTime) : ""}
                </Typography>
              </Stack>
              <Box sx={{ flex: 1, px: 1 }}>
                <Slider
                  value={heatHour}
                  min={0}
                  max={48}
                  step={1}
                  marks={[
                    { value: 0, label: "0h" },
                    { value: 12, label: "12h" },
                    { value: 24, label: "24h" },
                    { value: 36, label: "36h" },
                    { value: 48, label: "48h" },
                  ]}
                  onChange={(_, v) => onHeatHour(v)}
                  aria-label="Forecast hour offset from departure"
                  sx={{ color: "#0e7d96" }}
                />
              </Box>
              <FormControlLabel
                control={<Switch checked={showHeat} onChange={(e) => onShowHeat(e.target.checked)} />}
                label="Heatmap"
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Showing Route {selectedRoute?.id}
              {selectedRoute?.recommended ? " (Recommended)" : ""} · {plan.origin.name} →{" "}
              {plan.destination.name}. Slider is hours from departure; the full 49-hour corridor
              series is precomputed, so it moves instantly.
            </Typography>
          </Paper>

          <Paper elevation={1} sx={{ borderRadius: "16px", overflow: "hidden", position: "relative" }}>
            <Box sx={{ height: { xs: 480, lg: 620 }, position: "relative" }}>
              <MapView
                plan={plan}
                selectedRouteId={selectedRouteId}
                onSelectRoute={onSelectRoute}
                heatHour={heatHour}
                showHeat={showHeat}
                variant="weather"
              />

              {/* Legend, top right like the reference */}
              <Paper
                elevation={2}
                sx={{ position: "absolute", top: 12, right: 12, zIndex: 500, px: 1.6, py: 1.2, borderRadius: "12px" }}
              >
                <Stack spacing={0.6}>
                  {[
                    [<WaterDropOutlinedIcon key="r" sx={{ fontSize: 16, color: "#2563eb" }} />, "Rain"],
                    [<AcUnitIcon key="s" sx={{ fontSize: 16, color: "#0e7d96" }} />, "Snow"],
                    [null, "Heavy Rain", RISK_COLORS[3]],
                    [null, "Severe", RISK_COLORS[4]],
                  ].map(([icon, label, color]) => (
                    <Stack key={label} direction="row" spacing={1} alignItems="center">
                      {icon || <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: color, ml: 0.4 }} />}
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>
                        {label}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Paper>

              {/* Weather summary, bottom left like the reference.
                  Values come straight from the corridor API response. */}
              {summary && (
                <Paper
                  elevation={2}
                  sx={{
                    position: "absolute",
                    left: 12,
                    bottom: 12,
                    zIndex: 500,
                    px: 2.2,
                    py: 1.6,
                    borderRadius: "12px",
                    maxWidth: 360,
                  }}
                >
                  <Stack direction="row" spacing={2.5} alignItems="center">
                    <Box>
                      <Stack direction="row" spacing={0.8} alignItems="center">
                        <AirIcon color="primary" />
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>
                          {summary.hour?.weather?.wind_mph ?? "—"} mph
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Wind at corridor midpoint
                      </Typography>
                    </Box>
                    <Box>
                      <Typography variant="body2">
                        Rain: <strong>{summary.hour?.weather?.rain_in_per_hr ?? "—"} in/hr</strong>
                      </Typography>
                      <Typography variant="body2">
                        Snow: <strong>{summary.hour?.weather?.snow_in_per_hr ?? "—"} in/hr</strong>
                      </Typography>
                      <Stack direction="row" spacing={0.8} alignItems="center" sx={{ mt: 0.5 }}>
                        <Typography variant="caption" color="text.secondary">
                          Worst corridor risk:
                        </Typography>
                        <RiskChip level={summary.worst} />
                      </Stack>
                    </Box>
                  </Stack>
                </Paper>
              )}

              <Paper
                elevation={2}
                sx={{ position: "absolute", right: 12, bottom: 12, zIndex: 500, px: 1.6, py: 1, borderRadius: "12px", display: { xs: "none", md: "block" } }}
              >
                <RiskGradientLegend />
              </Paper>
            </Box>
          </Paper>
        </Stack>
      )}
    </Box>
  );
}
