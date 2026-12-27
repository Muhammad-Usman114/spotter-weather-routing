import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { RISK_COLORS, formatDateTime, routeColor } from "../risk.js";

function checkpointPopup(route, cp) {
  const w = cp.weather;
  const weather = w
    ? `Wind ${w.wind_mph ?? "—"} mph<br/>Rain ${w.rain_in_per_hr ?? "—"} in/hr<br/>Snow ${w.snow_in_per_hr ?? "—"} in/hr`
    : "Weather unknown (outside forecast horizon)";
  const rule = cp.risk.load_rule_applied ? `<br/><em>${cp.risk.load_rule_applied}</em>` : "";
  return `<strong>Route ${route.id} · mile ${Math.round(cp.distance_miles)}</strong><br/>
    ETA ${formatDateTime(cp.eta)}<br/>${weather}<br/>
    Risk: <strong style="color:${RISK_COLORS[cp.risk.level]}">${cp.risk.label}</strong>${rule}`;
}

function endpointIcon(letter, color) {
  return L.divIcon({
    className: "endpoint-icon",
    html: `<div style="background:${color};color:#fff;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45)">${letter}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/**
 * Imperative Leaflet map: route polylines, risk-coloured checkpoint markers,
 * A/B endpoints, and a canvas heat layer for the corridor forecast.
 * variant "comparison" draws all routes; variant "weather" emphasises the
 * selected route under a stronger heatmap. The heat layer redraws from
 * precomputed data, so moving the 0-48h slider never refetches.
 */
export default function MapView({
  plan,
  selectedRouteId,
  onSelectRoute,
  heatHour = 0,
  showHeat = false,
  variant = "comparison",
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const routeLayerRef = useRef(null);
  const heatCanvasRef = useRef(null);
  const fittedPlanRef = useRef(null);
  const stateRef = useRef({});
  stateRef.current = { plan, heatHour, showHeat, variant };

  // --- init once -----------------------------------------------------------
  useEffect(() => {
    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView([40.5, -96], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);

    const canvas = document.createElement("canvas");
    canvas.style.position = "absolute";
    canvas.style.pointerEvents = "none";
    canvas.style.zIndex = "450"; // above tiles, below markers/popups
    map.getPanes().overlayPane.appendChild(canvas);
    heatCanvasRef.current = canvas;

    const redrawHeat = () => drawHeat(map, canvas, stateRef.current);
    map.on("move zoom resize moveend zoomend", redrawHeat);
    mapRef.current = map;
    // Views mount/unmount on navigation; make sure Leaflet measures correctly.
    const t = setTimeout(() => {
      map.invalidateSize();
      redrawHeat();
    }, 60);
    return () => {
      clearTimeout(t);
      map.off("move zoom resize moveend zoomend", redrawHeat);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // --- routes + checkpoints -------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !plan) return;
    const layer = routeLayerRef.current;
    layer.clearLayers();
    const bounds = [];

    const routes =
      variant === "weather"
        ? plan.routes.filter((r) => r.id === selectedRouteId)
        : [...plan.routes].sort((a, b) => (a.id === selectedRouteId) - (b.id === selectedRouteId));

    for (const route of routes) {
      const selected = route.id === selectedRouteId;
      const latlngs = route.geometry.map(([lng, lat]) => [lat, lng]);
      latlngs.forEach((p) => bounds.push(p));
      const line = L.polyline(latlngs, {
        color: variant === "weather" ? "#2563eb" : routeColor(route),
        weight: variant === "weather" ? 5 : route.recommended ? 7 : selected ? 6 : 4,
        opacity: variant === "weather" || selected || route.recommended ? 0.95 : 0.45,
      }).addTo(layer);
      line.bindTooltip(
        `Route ${route.id}${route.recommended ? " (Recommended)" : ""} · ${route.distance_miles} mi`
      );
      line.on("click", () => onSelectRoute?.(route.id));

      for (const cp of route.checkpoints) {
        L.circleMarker([cp.lat, cp.lng], {
          radius: selected ? 6 : 3.5,
          color: "#ffffff",
          weight: 1.5,
          fillColor: RISK_COLORS[cp.risk.level],
          fillOpacity: selected ? 0.95 : 0.55,
        })
          .bindPopup(checkpointPopup(route, cp))
          .addTo(layer);
      }
    }

    L.marker([plan.origin.lat, plan.origin.lng], { icon: endpointIcon("A", "#22a447") })
      .bindPopup(`<strong>Origin</strong><br/>${plan.origin.name}`)
      .addTo(layer);
    L.marker([plan.destination.lat, plan.destination.lng], { icon: endpointIcon("B", "#d32f2f") })
      .bindPopup(`<strong>Destination</strong><br/>${plan.destination.name}`)
      .addTo(layer);

    // Fit only when a new plan arrives, not on route selection / view switch
    // to the same plan, so the map does not jump while exploring.
    if (bounds.length && fittedPlanRef.current !== plan) {
      fittedPlanRef.current = plan;
      map.fitBounds(bounds, { padding: [34, 34] });
    } else if (bounds.length && variant === "weather") {
      map.fitBounds(bounds, { padding: [34, 34] });
    }
    drawHeat(map, heatCanvasRef.current, stateRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, selectedRouteId, variant]);

  // --- heat slider / toggle --------------------------------------------------
  useEffect(() => {
    if (mapRef.current && heatCanvasRef.current) {
      drawHeat(mapRef.current, heatCanvasRef.current, stateRef.current);
    }
  }, [heatHour, showHeat, plan, variant]);

  return <div ref={containerRef} style={{ height: "100%", minHeight: 420, width: "100%" }} />;
}

function drawHeat(map, canvas, { plan, heatHour, showHeat, variant }) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const size = map.getSize();
  const topLeft = map.containerPointToLayerPoint([0, 0]);
  L.DomUtil.setPosition(canvas, topLeft);
  canvas.width = size.x;
  canvas.height = size.y;
  ctx.clearRect(0, 0, size.x, size.y);
  if (!plan || !showHeat) return;

  const strong = variant === "weather";
  const radius = Math.max(strong ? 46 : 34, Math.min(strong ? 110 : 90, map.getZoom() * (strong ? 13 : 11)));
  ctx.globalCompositeOperation = "lighter";
  for (const point of plan.corridor) {
    const hour = point.hourly[heatHour];
    if (!hour) continue;
    const p = map.latLngToLayerPoint([point.lat, point.lng]).subtract(topLeft);
    if (p.x < -radius || p.y < -radius || p.x > size.x + radius || p.y > size.y + radius) continue;
    const color = RISK_COLORS[hour.risk_level];
    const alpha = hour.risk_level === 0 ? 0.05 : (strong ? 0.10 : 0.12) + hour.risk_level * (strong ? 0.045 : 0.06);
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    gradient.addColorStop(0, hexToRgba(color, alpha));
    gradient.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
