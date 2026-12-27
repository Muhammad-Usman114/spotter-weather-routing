import { Box, Button, Chip, Paper, Typography } from "@mui/material";
import { RISK_BG, RISK_COLORS, RISK_LABELS } from "../risk.js";

export function PageHeader({ title, subtitle, action }) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: 2,
        flexWrap: "wrap",
        mb: 2.5,
      }}
    >
      <Box>
        <Typography variant="h5">{title}</Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {action}
    </Box>
  );
}

export function RiskChip({ level, label, size = "small" }) {
  return (
    <Chip
      size={size}
      label={label ?? RISK_LABELS[level] ?? "Unknown"}
      sx={{
        bgcolor: RISK_BG[level] ?? RISK_BG[0],
        color: RISK_COLORS[level] ?? RISK_COLORS[0],
        border: `1px solid ${RISK_COLORS[level] ?? RISK_COLORS[0]}55`,
        fontWeight: 700,
      }}
    />
  );
}

export function EmptyState({ title, message, actionLabel, onAction }) {
  return (
    <Paper elevation={1} sx={{ p: 4, textAlign: "center", borderRadius: "16px" }}>
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: actionLabel ? 2 : 0 }}>
        {message}
      </Typography>
      {actionLabel && (
        <Button variant="contained" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </Paper>
  );
}

export function RiskGradientLegend() {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Typography variant="caption" sx={{ fontWeight: 600 }}>
        Weather Risk:
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Low
      </Typography>
      <Box
        sx={{
          width: 110,
          height: 7,
          borderRadius: 4,
          background:
            "linear-gradient(90deg,#2e9e4f 0%,#a8c93a 30%,#f2a007 55%,#ef6c00 78%,#d32f2f 100%)",
        }}
      />
      <Typography variant="caption" color="text.secondary">
        Severe
      </Typography>
    </Box>
  );
}
