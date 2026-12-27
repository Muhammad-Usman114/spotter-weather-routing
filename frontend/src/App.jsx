import { useCallback, useRef, useState } from "react";
import {
  Avatar,
  Box,
  Drawer,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { planTrip } from "./api/client.js";
import Sidebar from "./components/Sidebar.jsx";
import PlanRouteView from "./components/PlanRouteView.jsx";
import ComparisonView from "./components/ComparisonView.jsx";
import WeatherMapView from "./components/WeatherMapView.jsx";
import DashboardView from "./components/DashboardView.jsx";
import HistoryView from "./components/HistoryView.jsx";
import SettingsView from "./components/SettingsView.jsx";
import { loadHistory, loadSettings, recordTrip, saveSettings } from "./store.js";

function defaultDepartureLocal() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(8, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toLocalInputValue(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}


export default function App() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [view, setView] = useState("dashboard");

  const [settings, setSettings] = useState(loadSettings);
  const [history, setHistory] = useState(loadHistory);

  const [form, setForm] = useState(() => ({
    origin: "",
    destination: "",
    departure: defaultDepartureLocal(),
    loadWeight: 42000,
    spacing: loadSettings().defaultSpacing,
  }));

  const [plan, setPlan] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [heatHour, setHeatHour] = useState(0);
  const [showHeat, setShowHeat] = useState(() => loadSettings().heatmapDefault);
  const [loading, setLoading] = useState(false);
  const [loadingTripId, setLoadingTripId] = useState(null);
  const [error, setError] = useState(null);
  const latestPlanRequestRef = useRef(0);

  const navigate = useCallback((next) => {
    setView(next);
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const runPlan = useCallback(
    async (requestForm, { goToComparison = true, tripId = null } = {}) => {
      const requestId = latestPlanRequestRef.current + 1;
      latestPlanRequestRef.current = requestId;
      const payload = {
        origin: requestForm.origin.trim(),
        destination: requestForm.destination.trim(),
        departure: new Date(requestForm.departure).toISOString(),
        load_weight_lb: Number(requestForm.loadWeight),
        checkpoint_spacing_miles:
          requestForm.spacing === "auto" ? null : Number(requestForm.spacing),
      };
      setLoading(true);
      setLoadingTripId(tripId);
      setError(null);
      try {
        const result = await planTrip(payload);
        // If the user clicked another trip while this request was running,
        // only the newest request may update the screen or history.
        if (latestPlanRequestRef.current !== requestId) return null;
        setPlan(result);
        setSelectedRouteId(result.recommended_route_id);
        setHeatHour(0);
        setHistory((prev) => recordTrip(prev, payload, result));
        if (goToComparison) navigate("comparison");
        return result;
      } catch (err) {
        if (latestPlanRequestRef.current === requestId) setError(err.message);
        return null;
      } finally {
        if (latestPlanRequestRef.current === requestId) {
          setLoading(false);
          setLoadingTripId(null);
        }
      }
    },
    [navigate]
  );

  const handleField = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const handleSettings = (next) => {
    setSettings(next);
    saveSettings(next);
    setForm((f) => ({ ...f, spacing: next.defaultSpacing }));
    setShowHeat(next.heatmapDefault);
  };

  const viewTrip = (trip) => {
    const nextForm = {
      origin: trip.originQuery,
      destination: trip.destinationQuery,
      departure: toLocalInputValue(trip.departure),
      loadWeight: trip.loadWeightLb,
      spacing: trip.spacing == null ? "auto" : String(trip.spacing),
    };
    setForm(nextForm);
    runPlan(nextForm, { goToComparison: true, tripId: trip.id });
  };

  const sidebar = <Sidebar view={view} onNavigate={navigate} />;

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      {/* Sidebar: fixed on desktop, drawer on mobile */}
      {!isMobile && (
        <Box sx={{ width: 248, flexShrink: 0, position: "sticky", top: 0, height: "100vh" }}>
          {sidebar}
        </Box>
      )}
      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { md: "none" }, "& .MuiDrawer-paper": { width: 248, border: "none" } }}
      >
        {sidebar}
      </Drawer>

      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        {/* Top bar */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: { xs: 2, md: 4 },
            py: 1.6,
            bgcolor: "#fff",
            borderBottom: "1px solid #e6eef1",
            position: "sticky",
            top: 0,
            zIndex: 600,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {isMobile && (
              <IconButton onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                <MenuIcon />
              </IconButton>
            )}
            <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
              Weather-Aware Truck Routing
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconButton aria-label="Notifications" size="small">
              <NotificationsNoneOutlinedIcon />
            </IconButton>
            <Avatar sx={{ width: 34, height: 34, bgcolor: "#06303a", fontSize: 13, fontWeight: 700 }}>
              MU
            </Avatar>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              Muhammad Usman
            </Typography>
            <KeyboardArrowDownIcon fontSize="small" color="action" />
          </Stack>
        </Box>

        <Box component="main" sx={{ px: { xs: 2, md: 4 }, py: 3, maxWidth: 1440, width: "100%", mx: "auto" }}>
          {view === "dashboard" && (
            <DashboardView history={history} loading={loading} onPlanRoute={() => navigate("plan")} onViewAll={() => navigate("history")} onViewTrip={viewTrip} />
          )}
          {view === "plan" && (
            <PlanRouteView
              {...form}
              onField={handleField}
              onSubmit={() => runPlan(form)}
              loading={loading}
              error={error}
            />
          )}
          {view === "comparison" && (
            <ComparisonView
              plan={plan}
              selectedRouteId={selectedRouteId}
              onSelectRoute={setSelectedRouteId}
              loading={loading}
              error={error}
              onPlanRoute={() => navigate("plan")}
            />
          )}
          {view === "weather" && (
            <WeatherMapView
              plan={plan}
              selectedRouteId={selectedRouteId}
              onSelectRoute={setSelectedRouteId}
              heatHour={heatHour}
              onHeatHour={setHeatHour}
              showHeat={showHeat}
              onShowHeat={setShowHeat}
              loading={loading}
              onPlanRoute={() => navigate("plan")}
            />
          )}
          {view === "history" && (
            <HistoryView history={history} onViewTrip={viewTrip} onPlanRoute={() => navigate("plan")} loadingTripId={loadingTripId} />
          )}
          {view === "settings" && <SettingsView settings={settings} onChange={handleSettings} />}

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mt: 4, textAlign: "center" }}
          >
            Built by Muhammad Usman · React + Material UI · Django REST Framework · OSRM ·
            Open-Meteo · OpenStreetMap
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
