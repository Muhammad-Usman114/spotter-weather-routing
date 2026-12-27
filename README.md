# Weather-Aware Truck Routing

A React + Django web app that helps a truck driver choose the safest route
based on **forecast weather at the truck's estimated arrival time, load
weight, and travel time**.

Built by **Muhammad Usman** as a Full Stack Developer assessment. Origin and
destination start empty; start typing a city name and pick from the
autocomplete suggestions (or type the full place name), then Find Routes.

## What it does

- Enter origin and destination (city autocomplete suggestions as you type),
  departure date/time and load weight.
- Generates **3 route options** from a routing API (OSRM alternatives, plus a
  via-waypoint request when OSRM returns fewer than three distinct routes).
- Samples **checkpoints every 10 / 25 / 50 miles** (auto by trip length,
  user-overridable) and reads the hourly forecast for the hour the truck is
  estimated to reach each checkpoint.
- Classifies risk with the exact wind / rain / snow thresholds and the
  load-weight wind rules from the brief (see Methodology).
- Recommends a route and explains **which criterion decided it**.
- Shows all routes, risk-coloured checkpoints with popups (ETA, wind, rain,
  snow, risk, load rule), route comparison cards, and a checkpoint table.
- Shows a **weather heatmap along the trip corridor with a 0–48 hour slider**.
  The full 49-hour corridor series is precomputed in one backend response,
  so the slider updates instantly with no refetching.

## Screens

- **Dashboard** — route and trip stats from your real searches in this browser
- **Plan a Route** — origin, destination, departure time and load weight, with the risk and load rules shown beside the form
- **Route Comparison** — three route cards, the recommended route with its reason, map with risk-coloured checkpoints, and a checkpoint table
- **Weather Map** — 0–48 hour heatmap slider along the trip corridor
- **Trip History** — past searches with search and date filter
- **Settings** — default checkpoint spacing and heatmap default, saved in the browser

A 5–10 minute Loom walkthrough of all six screens accompanies the submission.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), Material UI, Leaflet + OpenStreetMap tiles |
| Backend | Django + Django REST Framework |
| Routing | OSRM public router (free, no key) |
| Geocoding + weather | Open-Meteo (free, no key) |

No API keys or secrets are required anywhere, which keeps the hosted demo
working on free tiers.

## Architecture

```
frontend/src/
  App.jsx                 app shell: sidebar navigation, top bar, state
  components/Sidebar.jsx  dark teal navigation (Dashboard, Plan a Route,
                          Route Comparison, Weather Map, Trip History, Settings)
  components/PlanRouteView.jsx      trip form + risk/load rule cards
  components/ComparisonView.jsx     route cards + map + checkpoint table
  components/WeatherMapView.jsx     0-48h corridor heatmap slider
  components/MapView.jsx  imperative Leaflet map + canvas heat layer
  components/RouteCard.jsx, CheckpointTable.jsx, ui.jsx
  store.js                localStorage trip history + settings
  api/client.js           typed-ish API calls with readable errors

backend/
  config/settings.py      env-driven settings, CORS, cache
  routing/
    risk.py               PURE domain logic: thresholds, load rules,
                          segment mileage, ranking, explanation
    geo.py                PURE geometry: haversine, checkpoint sampling,
                          geometry simplification
    services.py           Open-Meteo + OSRM clients (timeouts, caching,
                          unit verification, graceful upstream errors)
    planner.py            orchestration: routes -> checkpoints -> batched
                          forecast -> risk -> ranking -> corridor series
    views.py              DRF endpoints + request validation
    tests.py              26 unit/API tests
```

The risk and geometry modules have **no Django or network imports**, so every
threshold boundary is unit-tested in isolation.

### API

- `GET /api/health/` → `{"status": "ok", ...}`
- `GET /api/suggest/?q=Chic` → city autocomplete suggestions
  (`{suggestions: [{label, name, admin1, country, lat, lng}]}`; empty list
  for short queries or upstream failure, never an error)
- `POST /api/plan/` with
  `{origin, destination, departure (ISO 8601), load_weight_lb, checkpoint_spacing_miles?}`
  → origin/destination, ranked routes (geometry, checkpoints with ETA +
  weather + risk, mileage-by-risk metrics), recommendation + reason,
  0–48h corridor forecast for the heatmap, and any warnings.

Forecast requests are batched (40 locations per Open-Meteo call) and cached;
geocoding is cached for 24h, routes for 1h, forecasts for 30 minutes.

## Risk methodology

Thresholds exactly as specified:

| Condition | Low | Moderate | High | Severe | No Travel |
|---|---|---|---|---|---|
| Wind (mph) | <25 | 25–34 | 35–44 | 45–54 | ≥55 |
| Rain (in/hr) | <0.10 | 0.10–0.25 | 0.25–0.50 | 0.50–1.00 | >1.00 |
| Snow (in/hr) | <0.5 | 0.5–1.0 | 1.0–2.0 | 2.0–3.0 | >3.0 |

Load rules:

- Wind ≥55 mph → **No Travel** for any load
- Wind 45–54 mph + load >30,000 lb → **No Travel**
- Wind 35–44 mph + load >40,000 lb → **Severe**

Decisions worth noting:

- **Boundaries:** lower bounds are inclusive (35 mph is High, 0.25 in/hr is
  High). The brief's two strict inequalities are honoured exactly: rain
  >1.00 and snow >3.0 are No Travel, so exactly 1.00 / 3.0 stay Severe.
  Load rules use strict `>` (exactly 30,000 / 40,000 lb does not escalate).
  Every boundary is covered by a unit test.
- **Units:** requested explicitly from Open-Meteo (`wind_speed_unit=mph`,
  `precipitation_unit=inch`) and verified against the response's
  `hourly_units`. Rain risk uses rain + showers as total liquid rate; snow is
  the forecast snowfall rate in inches/hour; wind is sustained 10 m wind.
- **Segment mileage:** each segment between checkpoints takes the *worse* of
  its two endpoint risk levels (conservative for a safety tool), weighted by
  segment length. Average risk is the distance-weighted mean level
  (Low=1 … No Travel=5) over known segments, with weather-coverage % shown.
- **Unknown weather is never Low.** Checkpoints outside the forecast horizon
  are marked Unknown, their miles count separately, and ranking penalises
  unknown miles so missing data cannot beat measured safety.
- **Ranking** is lexicographic: fewest No Travel miles (safety gate), then
  the brief's order — fewest Severe miles, fewest High miles, lowest average
  risk, shortest travel time. The UI states which criterion decided.

## Assumptions and limitations

- OSRM's public router uses a car profile; truck ETAs are therefore
  optimistic and there are no truck restrictions (height/weight/hazmat).
  A production version would use a truck routing profile.
- Checkpoint ETAs assume constant average speed along the route
  (duration × distance fraction); no rest stops or traffic model.
- Weather is read for the hour containing the ETA from a forecast grid model;
  it is an estimate, not a roadside observation.
- Departures are limited to the forecast horizon (past 2 days to +14 days)
  and validated with a clear error.
- The heatmap slider is relative to departure time (0h = departure).
- Route geometry is stride-simplified to ~700 points for map smoothness;
  checkpoint maths always uses the full geometry.

## Run locally

Backend (terminal 1):

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

Frontend (terminal 2):

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 (proxies /api to :8000)
```

Tests and build:

```bash
cd backend && .venv/bin/python manage.py test routing
cd frontend && npm run build
```

## Deployment (free tiers, no keys)

Recommended — one free Render service for the whole app:

1. Push this repo to GitHub.
2. Render → New Web Service from the repo. `render.yaml` is included; it
   builds the included `Dockerfile`, which builds the React frontend and
   serves it from Django alongside the API. One service, one hosted link,
   no separate frontend account and no CORS or API URL configuration.
3. Open the service URL and confirm the app loads, then check
   `<service-url>/api/health/` returns `{"status":"ok"}`.

Locally the same image runs with `docker build -t spotter-routing .` then
`docker run -p 8000:8000 spotter-routing`.

This is the only hosting setup used: one Render Docker service serves the
React frontend, its images and the Django API on a single link. No separate
frontend hosting account is needed.

Free-tier note: Render free services sleep when idle, so the first request
after a quiet period can take ~30–60 seconds. Open the hosted link once
before sharing it.

## Deliverables

- GitHub repository (this code)
- Hosted application (see Deployment)
- 5–10 minute Loom walkthrough — script in `LOOM_SCRIPT.md`
- Submission steps in `SUBMISSION_CHECKLIST.md`

## License

Copyright © 2026 Muhammad Usman. All rights reserved. This code was written
for evaluation purposes; no license is granted for production use.
