import { Alert, Box, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import MapView from "./MapView.jsx";
import RouteCard from "./RouteCard.jsx";
import CheckpointTable from "./CheckpointTable.jsx";
import { EmptyState, PageHeader, RiskGradientLegend } from "./ui.jsx";
import { RISK_COLORS } from "../risk.js";

function MapLegend() {
  const items = [
    [1, "Low Risk"],
    [2, "Moderate"],
    [3, "High"],
    [4, "Severe"],
    [5, "No Travel"],
  ];
  return (
    <Paper
      elevation={2}
      sx={{ position: "absolute", top: 12, right: 12, zIndex: 500, px: 1.6, py: 1.2, borderRadius: "12px" }}
    >
      <Stack spacing={0.5}>
        {items.map(([level, label]) => (
          <Stack key={level} direction="row" spacing={1} alignItems="center">
            <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: RISK_COLORS[level] }} />
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {label}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}

export default function ComparisonView({ plan, selectedRouteId, onSelectRoute, loading, error, onPlanRoute }) {
  const selectedRoute =
    plan?.routes.find((r) => r.id === selectedRouteId) || plan?.routes[0] || null;

  return (
    <Box>
      <PageHeader
        title="Route Comparison"
        subtitle="Here are 3 route options based on weather and load rules"
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {plan?.warnings?.map((w) => (
        <Alert key={w} severity="warning" sx={{ mb: 2 }}>
          {w}
        </Alert>
      ))}

      {!plan && loading && (
        <Paper elevation={1} sx={{ p: 5, textAlign: "center", borderRadius: "16px" }}>
          <CircularProgress />
          <Typography sx={{ mt: 2 }}>Fetching routes and hourly weather…</Typography>
        </Paper>
      )}

      {!plan && !loading && (
        <EmptyState
          title="No routes yet"
          message="Plan a route first and the comparison will appear here."
          actionLabel="Plan a Route"
          onAction={onPlanRoute}
        />
      )}

      {plan && (
        <Stack spacing={2.5}>
          <Alert severity="success" sx={{ borderRadius: "12px" }}>
            <strong>
              {plan.origin.name} → {plan.destination.name}
            </strong>{" "}
            · {plan.recommendation_reason}
          </Alert>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "minmax(330px, 4fr) 8fr" },
              gap: 2.5,
              alignItems: "start",
            }}
          >
            <Stack spacing={2.2} sx={{ pt: 1 }}>
              {[...plan.routes].sort((a, b) => a.id - b.id).map((route) => (
                <RouteCard
                  key={route.id}
                  route={route}
                  selected={route.id === selectedRouteId}
                  onSelect={onSelectRoute}
                />
              ))}
              <Paper variant="outlined" sx={{ p: 2, borderRadius: "16px" }}>
                <Typography variant="subtitle2" gutterBottom>
                  How the recommendation works
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Routes are ranked by fewest No Travel miles, then fewest Severe miles, fewest High
                  miles, lowest average risk, and finally shortest travel time. Missing forecast
                  data is Unknown, never assumed safe. Routing by OSRM, weather by Open-Meteo.
                </Typography>
              </Paper>
            </Stack>

            <Paper elevation={1} sx={{ borderRadius: "16px", overflow: "hidden", position: "relative" }}>
              <Box sx={{ height: { xs: 460, lg: 640 }, position: "relative" }}>
                <MapView
                  plan={plan}
                  selectedRouteId={selectedRouteId}
                  onSelectRoute={onSelectRoute}
                  variant="comparison"
                />
                <MapLegend />
                <Paper
                  elevation={2}
                  sx={{ position: "absolute", left: 12, bottom: 12, zIndex: 500, px: 1.6, py: 1, borderRadius: "12px" }}
                >
                  <RiskGradientLegend />
                </Paper>
              </Box>
            </Paper>
          </Box>

          {selectedRoute && <CheckpointTable route={selectedRoute} />}
        </Stack>
      )}
    </Box>
  );
}
