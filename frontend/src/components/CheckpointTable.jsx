import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { formatDateTime } from "../risk.js";
import { RiskChip } from "./ui.jsx";

export default function CheckpointTable({ route }) {
  if (!route) return null;
  return (
    <Paper elevation={1} sx={{ borderRadius: "16px", overflow: "hidden" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, p: 2.2, pb: 1.2 }}>
        Route {route.id} checkpoints
        <Typography component="span" variant="body2" color="text.secondary">
          {"  "}· weather at the truck&apos;s estimated arrival time
        </Typography>
      </Typography>
      <TableContainer sx={{ maxHeight: 420 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {["Mile", "ETA", "Wind (mph)", "Rain (in/hr)", "Snow (in/hr)", "Risk", "Load rule"].map(
                (h, i) => (
                  <TableCell
                    key={h}
                    align={i >= 2 && i <= 4 ? "right" : "left"}
                    sx={{ fontWeight: 700, color: "text.secondary", bgcolor: "#f4f8f9" }}
                  >
                    {h}
                  </TableCell>
                )
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {route.checkpoints.map((cp, i) => (
              <TableRow key={i} hover>
                <TableCell>{Math.round(cp.distance_miles)}</TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDateTime(cp.eta)}</TableCell>
                <TableCell align="right">{cp.weather?.wind_mph ?? "—"}</TableCell>
                <TableCell align="right">{cp.weather?.rain_in_per_hr ?? "—"}</TableCell>
                <TableCell align="right">{cp.weather?.snow_in_per_hr ?? "—"}</TableCell>
                <TableCell>
                  <RiskChip level={cp.risk.level} label={cp.risk.label} />
                </TableCell>
                <TableCell>
                  <Typography variant="caption">{cp.risk.load_rule_applied || "—"}</Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
