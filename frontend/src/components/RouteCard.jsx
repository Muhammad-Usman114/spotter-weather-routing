import { Box, Card, CardActionArea, Chip, LinearProgress, Stack, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { RISK_COLORS, RISK_LABELS, formatDateTime, formatDuration, routeColor, routeRiskLevel } from "../risk.js";
import { RiskChip } from "./ui.jsx";

function SegmentBar({ metrics, totalMiles }) {
  const segments = [
    ["Low", metrics.low_miles, RISK_COLORS[1]],
    ["Moderate", metrics.moderate_miles, RISK_COLORS[2]],
    ["High", metrics.high_miles, RISK_COLORS[3]],
    ["Severe", metrics.severe_miles, RISK_COLORS[4]],
    ["No Travel", metrics.no_travel_miles, RISK_COLORS[5]],
    ["Unknown", metrics.unknown_miles, RISK_COLORS[0]],
  ].filter(([, miles]) => miles > 0);
  return (
    <Box>
      <Box sx={{ display: "flex", height: 7, borderRadius: 4, overflow: "hidden", bgcolor: "#eceff1" }}>
        {segments.map(([label, miles, color]) => (
          <Box
            key={label}
            title={`${label}: ${miles} mi`}
            sx={{ width: `${(miles / Math.max(totalMiles, 1)) * 100}%`, bgcolor: color }}
          />
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary">
        {segments.map(([label, miles]) => `${label} ${miles} mi`).join(" · ")}
      </Typography>
    </Box>
  );
}

export default function RouteCard({ route, selected, onSelect }) {
  const m = route.metrics;
  const level = routeRiskLevel(route);
  const avg = m.average_risk;

  return (
    <Card
      elevation={selected ? 3 : 1}
      sx={{
        borderRadius: "16px",
        border: "2px solid",
        borderColor: route.recommended ? "#0e7d96" : selected ? routeColor(route) : "transparent",
        position: "relative",
        overflow: "visible",
      }}
    >
      {route.recommended && (
        <Chip
          icon={<CheckCircleIcon sx={{ fontSize: 16, color: "#fff !important" }} />}
          label="Recommended"
          size="small"
          sx={{
            position: "absolute",
            top: -12,
            left: 14,
            bgcolor: "#0e7d96",
            color: "#fff",
            fontWeight: 700,
            zIndex: 1,
          }}
        />
      )}
      <CardActionArea onClick={() => onSelect(route.id)} sx={{ borderRadius: "16px" }}>
        <Box sx={{ p: 2.2, pt: route.recommended ? 2.6 : 2.2 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Box sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: routeColor(route) }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                Route {route.id}
              </Typography>
              <Chip label={`Rank #${route.rank}`} size="small" variant="outlined" />
            </Stack>
            <RiskChip level={level} label={`${RISK_LABELS[level]}${level === 1 ? " Risk" : ""}`} />
          </Stack>

          <Typography variant="body1" sx={{ mt: 1, fontWeight: 700 }}>
            {Math.round(route.distance_miles)} mi
            <Typography component="span" color="text.secondary" sx={{ fontWeight: 500 }}>
              {"  ·  "}
              {formatDuration(route.duration_seconds)}
              {"  ·  arrives "}
              {formatDateTime(route.arrival)}
            </Typography>
          </Typography>

          {/* Average-risk progress bar, coloured by headline risk */}
          <LinearProgress
            variant="determinate"
            value={avg == null ? 0 : Math.min(100, (avg / 5) * 100)}
            sx={{
              mt: 1.2,
              height: 6,
              borderRadius: 4,
              bgcolor: "#edf2f4",
              "& .MuiLinearProgress-bar": { bgcolor: RISK_COLORS[level], borderRadius: 4 },
            }}
          />
          <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.6 }}>
            <Typography variant="caption" color="text.secondary">
              Avg risk <strong>{avg ?? "unknown"}</strong> / 5
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Severe {m.severe_miles} mi · High {m.high_miles} mi
              {m.no_travel_miles > 0 ? ` · No Travel ${m.no_travel_miles} mi` : ""}
            </Typography>
          </Stack>

          <Box sx={{ mt: 1.2 }}>
            <SegmentBar metrics={m} totalMiles={route.distance_miles} />
          </Box>

          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.8 }}>
            Checkpoints every {route.checkpoint_spacing_miles} mi · {m.weather_coverage_pct}% weather
            coverage
            {route.source === "via_waypoint" ? " · via-waypoint alternative" : ""}
          </Typography>
        </Box>
      </CardActionArea>
    </Card>
  );
}
