import {
  Box,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { PageHeader } from "./ui.jsx";

export default function SettingsView({ settings, onChange }) {
  return (
    <Box>
      <PageHeader title="Settings" subtitle="Preferences saved in this browser" />
      <Paper elevation={1} sx={{ p: 3, borderRadius: "16px", maxWidth: 640 }}>
        <Stack spacing={3}>
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Default checkpoint interval
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={settings.defaultSpacing}
              onChange={(_, v) => v && onChange({ ...settings, defaultSpacing: v })}
              sx={{
                "& .MuiToggleButton-root": { borderRadius: "20px !important", mx: 0.4, textTransform: "none", fontWeight: 600 },
                "& .Mui-selected": { bgcolor: "#0a5a6e !important", color: "#fff !important" },
              }}
            >
              <ToggleButton value="auto">Auto</ToggleButton>
              <ToggleButton value="10">10 miles</ToggleButton>
              <ToggleButton value="25">25 miles</ToggleButton>
              <ToggleButton value="50">50 miles</ToggleButton>
            </ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.8 }}>
              Applied to the Plan a Route form. Auto picks 10 / 25 / 50 miles by trip length.
            </Typography>
          </Box>

          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Weather heatmap
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.heatmapDefault}
                  onChange={(e) => onChange({ ...settings, heatmapDefault: e.target.checked })}
                />
              }
              label="Show heatmap by default on the Weather Map"
            />
          </Box>

          <Box>
            <Typography variant="subtitle2" gutterBottom>
              Units
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Imperial (miles, mph, inches per hour, pounds), as specified in the assessment brief.
              Risk thresholds are defined in these units, so they are not switchable.
            </Typography>
          </Box>

          <Box>
            <Typography variant="subtitle2" gutterBottom>
              About
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Weather-Aware Truck Routing by Muhammad Usman. React + Material UI frontend, Django
              REST Framework backend. Routing by OSRM, weather and geocoding by Open-Meteo, map
              tiles by OpenStreetMap. Trip history and these settings never leave your browser.
            </Typography>
          </Box>
        </Stack>
      </Paper>
    </Box>
  );
}
