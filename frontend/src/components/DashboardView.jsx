import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { PageHeader, RiskChip } from "./ui.jsx";
import { dashboardStats } from "../store.js";
import { formatDateTime } from "../risk.js";
import { truckHeroImage } from "../truckImages.js";

function StatCard({ icon, value, label, iconColor, iconBg }) {
  return (
    <Paper elevation={1} sx={{ p: 2.4, borderRadius: "16px", display: "flex", gap: 2, alignItems: "center" }}>
      <Box
        sx={{
          width: 52,
          height: 52,
          borderRadius: "12px",
          bgcolor: iconBg,
          color: iconColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </Box>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
          {value}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
      </Box>
    </Paper>
  );
}

export default function DashboardView({ history, loading, onPlanRoute, onViewAll, onViewTrip }) {
  const stats = dashboardStats(history);
  const recent = history.slice(0, 5);

  return (
    <Box>
      <PageHeader title="Dashboard" subtitle="Overview of your routing activity" />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", xl: "repeat(4, 1fr)" },
          gap: 2.5,
          mb: 2.5,
        }}
      >
        <StatCard
          icon={<LocalShippingOutlinedIcon />}
          value={stats.totalRoutes}
          label="Total Routes"
          iconColor="#0e7d96"
          iconBg="#e6f3f6"
        />
        <StatCard
          icon={<CheckCircleIcon />}
          value={stats.completedTrips}
          label="Completed Trips"
          iconColor="#2e9e4f"
          iconBg="#e3f4e5"
        />
        <StatCard
          icon={<WarningAmberIcon />}
          value={stats.weatherAlerts}
          label="Weather Alerts"
          iconColor="#d32f2f"
          iconBg="#fbdede"
        />
        <StatCard
          icon={<AccessTimeIcon />}
          value={stats.avgTravelHours == null ? "—" : `${stats.avgTravelHours.toFixed(1)} hrs`}
          label="Avg Travel Time"
          iconColor="#2563eb"
          iconBg="#e5ecfd"
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "7fr 5fr" },
          gap: 2.5,
          alignItems: "stretch",
        }}
      >
        <Paper elevation={1} sx={{ p: 3, borderRadius: "16px" }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Recent Route Searches
            </Typography>
            {history.length > 0 && (
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={onViewAll}>
                View All
              </Button>
            )}
          </Stack>

          {recent.length === 0 && (
            <Box sx={{ py: 3, textAlign: "center" }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {loading
                  ? "Loading your first route plan…"
                  : "No route searches yet. Plan your first route and it will show up here."}
              </Typography>
              {!loading && (
                <Button variant="contained" onClick={onPlanRoute}>
                  Plan a Route
                </Button>
              )}
            </Box>
          )}

          <Stack divider={<Box sx={{ borderBottom: "1px solid #eef3f5" }} />}>
            {recent.map((trip) => (
              <Stack
                key={trip.id}
                direction="row"
                alignItems="center"
                spacing={1.5}
                sx={{ py: 1.6, cursor: "pointer", "&:hover": { bgcolor: "#f7fafb" }, borderRadius: 1, px: 1 }}
                onClick={() => onViewTrip(trip)}
              >
                <PlaceOutlinedIcon color="primary" fontSize="small" />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                    {trip.originName} → {trip.destinationName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatDateTime(trip.departure)}
                  </Typography>
                </Box>
                <RiskChip
                  level={trip.riskLevel}
                  label={trip.riskLevel === 1 ? "Safe" : undefined}
                />
              </Stack>
            ))}
          </Stack>
        </Paper>

        {/* Hero card */}
        <Paper
          elevation={1}
          sx={{
            borderRadius: "16px",
            overflow: "hidden",
            position: "relative",
            minHeight: 300,
            color: "#fff",
            backgroundImage:
              `linear-gradient(90deg, rgba(4,32,40,.88) 0%, rgba(4,32,40,.55) 55%, rgba(4,32,40,.15) 100%), url(${truckHeroImage})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            display: "flex",
            alignItems: "center",
          }}
        >
          <Box sx={{ p: 3.5, maxWidth: 340 }}>
            <ShieldOutlinedIcon sx={{ fontSize: 40, color: "#7fd4e8", mb: 1 }} />
            <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>
              Drive Safe
              <br />
              with Spotter
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.9, mb: 2.5 }}>
              Weather-aware routing for a safer journey.
            </Typography>
            <Button
              variant="contained"
              endIcon={<ArrowForwardIcon />}
              onClick={onPlanRoute}
              sx={{ bgcolor: "#0e7d96", "&:hover": { bgcolor: "#0a5a6e" }, borderRadius: 5, px: 2.5 }}
            >
              Plan a Route
            </Button>
          </Box>
        </Paper>
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2.5 }}>
        Stats are computed from your real route searches stored in this browser. Weather Alerts
        counts trips whose recommended route had High, Severe or No Travel miles.
      </Typography>
    </Box>
  );
}
