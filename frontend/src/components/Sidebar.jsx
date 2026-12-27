import { Box, List, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import AltRouteOutlinedIcon from "@mui/icons-material/AltRouteOutlined";
import CompareArrowsOutlinedIcon from "@mui/icons-material/CompareArrowsOutlined";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import { truckSidebarImage } from "../truckImages.js";

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: <DashboardOutlinedIcon /> },
  { id: "plan", label: "Plan a Route", icon: <AltRouteOutlinedIcon /> },
  { id: "comparison", label: "Route Comparison", icon: <CompareArrowsOutlinedIcon /> },
  { id: "weather", label: "Weather Map", icon: <MapOutlinedIcon /> },
  { id: "history", label: "Trip History", icon: <HistoryOutlinedIcon /> },
  { id: "settings", label: "Settings", icon: <SettingsOutlinedIcon /> },
];

/** Dotted-circle mark like the reference logo. */
function LogoMark() {
  const dots = [];
  const rings = [
    { r: 3.2, n: 6, size: 2.4 },
    { r: 7.5, n: 10, size: 2.8 },
    { r: 12, n: 14, size: 3.2 },
  ];
  rings.forEach(({ r, n, size }, ringIdx) => {
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * Math.PI * 2 + ringIdx * 0.35;
      dots.push(
        <circle
          key={`${ringIdx}-${i}`}
          cx={16 + r * Math.cos(angle)}
          cy={16 + r * Math.sin(angle)}
          r={size / 2}
          fill="#fff"
          opacity={0.55 + ringIdx * 0.2}
        />
      );
    }
  });
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      {dots}
    </svg>
  );
}

export default function Sidebar({ view, onNavigate }) {
  return (
    <Box
      sx={{
        width: 248,
        height: "100%",
        bgcolor: "#06303a",
        color: "#fff",
        display: "flex",
        flexDirection: "column",
        backgroundImage: "linear-gradient(180deg,#073845 0%,#052a33 100%)",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.2, px: 2.5, pt: 2.5, pb: 2 }}>
        <LogoMark />
        <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
          spotter
        </Typography>
      </Box>

      <List sx={{ px: 1.5, flex: 1 }}>
        {NAV_ITEMS.map((item) => {
          const active = view === item.id;
          return (
            <ListItemButton
              key={item.id}
              selected={active}
              onClick={() => onNavigate(item.id)}
              sx={{
                borderRadius: "12px",
                mb: 0.6,
                py: 1.1,
                color: active ? "#fff" : "rgba(255,255,255,.78)",
                "&.Mui-selected": { bgcolor: "#0e7d96", color: "#fff" },
                "&.Mui-selected:hover": { bgcolor: "#0e7d96" },
                "&:hover": { bgcolor: "rgba(255,255,255,.08)" },
              }}
            >
              <ListItemIcon sx={{ color: "inherit", minWidth: 38 }}>{item.icon}</ListItemIcon>
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{ fontSize: 14.5, fontWeight: active ? 700 : 500 }}
              />
            </ListItemButton>
          );
        })}
      </List>

      <Box sx={{ px: 2.5, pb: 2.5 }}>
        <Box
          component="img"
          src={truckSidebarImage}
          alt="Truck on the road"
          sx={{
            width: "100%",
            height: 104,
            objectFit: "cover",
            borderRadius: "12px",
            display: "block",
            mb: 1.5,
            opacity: 0.92,
          }}
        />
        <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.35 }}>
          Smarter Routes.
          <br />
          Safer Journeys.
        </Typography>
      </Box>
    </Box>
  );
}
