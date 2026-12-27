import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ScaleOutlinedIcon from "@mui/icons-material/ScaleOutlined";
import SearchIcon from "@mui/icons-material/Search";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { PageHeader } from "./ui.jsx";
import { suggestPlaces } from "../api/client.js";

const RISK_ROWS = [
  ["Wind", "<25 mph", "25–34", "35–44", "45–54", "≥55 mph"],
  ["Rain", "<0.10 in/hr", "0.10–0.25", "0.25–0.50", "0.50–1.00", ">1.00"],
  ["Snow", "<0.5 in/hr", "0.5–1.0", "1.0–2.0", "2.0–3.0", ">3.0"],
];

const LOAD_RULES = [
  "≥55 mph wind → No Travel for any load",
  "45–54 mph wind + load over 30,000 lb → No Travel",
  "35–44 mph wind + load over 40,000 lb → Severe",
];

/**
 * Location input with city suggestions as the user types (freeSolo, so
 * free-typed text still submits exactly as before). Suggestions come from
 * the backend /api/suggest/ proxy, debounced; any failure just means no
 * dropdown, never a blocked form.
 */
function LocationField({ value, onChange, placeholder, iconColor }) {
  const [options, setOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const focusedRef = useRef(false);

  useEffect(() => {
    const q = (value || "").trim();
    if (!focusedRef.current || q.length < 2) {
      setOptions([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingOptions(true);
      const suggestions = await suggestPlaces(q, controller.signal);
      if (!controller.signal.aborted) {
        setOptions(suggestions);
        setLoadingOptions(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  return (
    <Autocomplete
      freeSolo
      fullWidth
      size="small"
      options={options}
      loading={loadingOptions}
      filterOptions={(opts) => opts}
      getOptionLabel={(option) => (typeof option === "string" ? option : option.label)}
      isOptionEqualToValue={(option, val) =>
        (typeof option === "string" ? option : option.label) ===
        (typeof val === "string" ? val : val?.label)
      }
      value={value}
      onChange={(_, selected) => {
        if (selected == null) onChange("");
        else onChange(typeof selected === "string" ? selected : selected.label);
      }}
      onInputChange={(_, input, reason) => {
        if (reason === "input" || reason === "clear") onChange(input);
      }}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={() => {
        focusedRef.current = false;
      }}
      noOptionsText={
        (value || "").trim().length < 2 ? "Start typing a city name" : "No matching cities"
      }
      renderOption={(props, option) => (
        <li {...props} key={option.label}>
          <PlaceOutlinedIcon fontSize="small" color="primary" style={{ marginRight: 8 }} />
          {option.label}
        </li>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder={placeholder}
          InputProps={{
            ...params.InputProps,
            startAdornment: (
              <InputAdornment position="start">
                <PlaceOutlinedIcon fontSize="small" sx={{ color: iconColor }} />
              </InputAdornment>
            ),
          }}
        />
      )}
    />
  );
}

function FieldLabel({ children }) {
  return (
    <Typography variant="caption" sx={{ fontWeight: 600, color: "text.secondary", mb: 0.6, display: "block" }}>
      {children}
    </Typography>
  );
}

export default function PlanRouteView({
  origin,
  destination,
  departure,
  loadWeight,
  spacing,
  onField,
  onSubmit,
  loading,
  error,
}) {
  const canSubmit = origin.trim() && destination.trim() && departure && Number(loadWeight) >= 0 && !loading;

  return (
    <Box>
      <PageHeader title="Plan a Route" subtitle="Enter your trip details to get the safest route" />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "minmax(340px, 5fr) 7fr" },
          gap: 2.5,
          alignItems: "start",
        }}
      >
        {/* Trip details */}
        <Paper elevation={1} sx={{ p: 3, borderRadius: "16px" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
            Trip Details
          </Typography>
          <Stack spacing={2}>
            <Box>
              <FieldLabel>Origin</FieldLabel>
              <LocationField
                value={origin}
                onChange={(v) => onField("origin", v)}
                placeholder="Start typing a city, e.g. Chicago"
                iconColor="#0a5a6e"
              />
            </Box>
            <Box>
              <FieldLabel>Destination</FieldLabel>
              <LocationField
                value={destination}
                onChange={(v) => onField("destination", v)}
                placeholder="Start typing a city, e.g. Denver"
                iconColor="#d32f2f"
              />
            </Box>
            <Box>
              <FieldLabel>Departure Date &amp; Time</FieldLabel>
              <TextField
                fullWidth
                size="small"
                type="datetime-local"
                value={departure}
                onChange={(e) => onField("departure", e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <CalendarMonthOutlinedIcon fontSize="small" color="primary" />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>
            <Box>
              <FieldLabel>Load Weight</FieldLabel>
              <TextField
                fullWidth
                size="small"
                type="number"
                value={loadWeight}
                onChange={(e) => onField("loadWeight", e.target.value)}
                inputProps={{ min: 0, max: 200000, step: 500 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <ScaleOutlinedIcon fontSize="small" color="primary" />
                    </InputAdornment>
                  ),
                  endAdornment: <InputAdornment position="end">lb</InputAdornment>,
                }}
                helperText="Wind risk escalates above 30,000 lb and 40,000 lb."
              />
            </Box>
            <Box>
              <FieldLabel>Checkpoint Interval</FieldLabel>
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                value={spacing}
                onChange={(_, v) => v && onField("spacing", v)}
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
              <Typography variant="caption" color="text.secondary">
                Auto picks 10 / 25 / 50 miles by trip length.
              </Typography>
            </Box>

            {error && <Alert severity="error">{error}</Alert>}

            <Button
              variant="contained"
              size="large"
              fullWidth
              disabled={!canSubmit}
              onClick={onSubmit}
              startIcon={loading ? <CircularProgress size={18} color="inherit" /> : <SearchIcon />}
              sx={{ py: 1.3, bgcolor: "#06303a", "&:hover": { bgcolor: "#0a5a6e" } }}
            >
              {loading ? "Checking routes & weather…" : "Find Routes"}
            </Button>
          </Stack>
        </Paper>

        {/* Risk + load rules */}
        <Stack spacing={2.5}>
          <Paper elevation={1} sx={{ p: 3, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
              <InfoOutlinedIcon color="primary" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Risk Rules
              </Typography>
            </Stack>
            <Box sx={{ overflowX: "auto" }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {["Condition", "Low", "Moderate", "High", "Severe", "No Travel"].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 700, color: "text.secondary", borderBottom: "2px solid #e3ecef" }}>
                        {h}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {RISK_ROWS.map((row) => (
                    <TableRow key={row[0]}>
                      {row.map((cell, i) => (
                        <TableCell key={i} sx={{ fontWeight: i === 0 ? 700 : 400, whiteSpace: "nowrap" }}>
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
            <Typography variant="caption" color="text.secondary">
              Weather is sampled at each checkpoint for the hour the truck is estimated to arrive there.
            </Typography>
          </Paper>

          <Paper elevation={1} sx={{ p: 3, borderRadius: "16px", bgcolor: "#eef6f8" }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <ScaleOutlinedIcon color="primary" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Load Rules
              </Typography>
            </Stack>
            <Stack component="ul" spacing={0.6} sx={{ m: 0, pl: 2.5 }}>
              {LOAD_RULES.map((rule) => (
                <Typography component="li" variant="body2" key={rule}>
                  {rule}
                </Typography>
              ))}
            </Stack>
          </Paper>
        </Stack>
      </Box>
    </Box>
  );
}
