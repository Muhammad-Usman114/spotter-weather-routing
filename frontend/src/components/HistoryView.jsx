import { useMemo, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { EmptyState, PageHeader, RiskChip } from "./ui.jsx";
import { formatDateTime, formatDuration } from "../risk.js";

const RANGES = [
  { value: "30", label: "Last 30 Days", days: 30 },
  { value: "7", label: "Last 7 Days", days: 7 },
  { value: "90", label: "Last 90 Days", days: 90 },
  { value: "all", label: "All Time", days: null },
];

export default function HistoryView({ history, onViewTrip, onPlanRoute, loadingTripId }) {
  const [query, setQuery] = useState("");
  const [range, setRange] = useState("30");

  const rows = useMemo(() => {
    const days = RANGES.find((r) => r.value === range)?.days;
    const cutoff = days ? Date.now() - days * 24 * 3600 * 1000 : null;
    const q = query.trim().toLowerCase();
    return history.filter((trip) => {
      if (cutoff && new Date(trip.createdAt).getTime() < cutoff) return false;
      if (
        q &&
        !trip.destinationName.toLowerCase().includes(q) &&
        !trip.destinationQuery.toLowerCase().includes(q) &&
        !trip.originName.toLowerCase().includes(q)
      )
        return false;
      return true;
    });
  }, [history, query, range]);

  return (
    <Box>
      <PageHeader
        title="Trip History"
        subtitle="View your previous route searches and results"
        action={
          <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
            <TextField
              size="small"
              placeholder="Search by destination…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              sx={{ minWidth: 240, bgcolor: "#fff" }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              select
              size="small"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              sx={{ minWidth: 150, bgcolor: "#fff" }}
            >
              {RANGES.map((r) => (
                <MenuItem key={r.value} value={r.value}>
                  {r.label}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        }
      />

      {history.length === 0 ? (
        <EmptyState
          title="No trips yet"
          message="Your planned routes will be saved here in this browser."
          actionLabel="Plan a Route"
          onAction={onPlanRoute}
        />
      ) : (
        <Paper elevation={1} sx={{ borderRadius: "16px", overflow: "hidden" }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  {["#", "From", "To", "Date & Time", "Recommended Route", "Risk Level", "Travel Time", "Actions"].map(
                    (h) => (
                      <TableCell
                        key={h}
                        sx={{ fontWeight: 700, color: "text.secondary", bgcolor: "#f4f8f9", whiteSpace: "nowrap" }}
                      >
                        {h}
                      </TableCell>
                    )
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((trip, i) => (
                  <TableRow key={trip.id} hover>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{trip.originName}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{trip.destinationName}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(trip.departure)}</TableCell>
                    <TableCell>
                      {trip.recommendedRouteId ? `Route ${trip.recommendedRouteId}` : "—"}
                    </TableCell>
                    <TableCell>
                      <RiskChip level={trip.riskLevel} />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatDuration(trip.durationSeconds)}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={loadingTripId === trip.id}
                        onClick={() => onViewTrip(trip)}
                        startIcon={
                          loadingTripId === trip.id ? (
                            <CircularProgress size={14} color="inherit" />
                          ) : undefined
                        }
                        sx={{
                          bgcolor: "#06303a",
                          "&:hover": { bgcolor: "#0a5a6e" },
                          borderRadius: 5,
                          px: 2,
                          minWidth: 132,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {loadingTripId === trip.id ? "Loading…" : "View Details"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                      <Typography variant="body2" color="text.secondary">
                        No trips match this search and date range.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
        History is stored locally in your browser (latest 20 trips). View Details re-runs the plan
        so the weather forecast is fresh.
      </Typography>
    </Box>
  );
}
