# Loom walkthrough script (5–10 minutes)

Record with the hosted app open on the **Dashboard** (origin and destination start empty; you will type the demo trip live). Use the left sidebar to move between Dashboard, Plan a Route, Route Comparison, Weather Map, Trip History and Settings as the script says. Speak
slowly and simply. Total target: about 7 minutes. You do not need to read
word for word — follow the points.

## 0:00–0:40 — Introduction

"Hello, my name is Muhammad Usman. This is my assessment project, a
weather-aware truck routing application built with React, Material UI, and
Django. The idea is simple: a truck driver enters the origin, destination,
departure time, and load weight, and the app recommends the safest route
based on the weather the truck will actually meet on the way."

## 0:40–1:10 — Dashboard, history and settings

- Point at the Dashboard stat cards: "These numbers come from my real route
  searches stored in this browser, not fixed sample data."
- Click Trip History: show search, the date filter, and View Details.
- Click Settings briefly: "Default checkpoint spacing and the heatmap
  default are saved in the browser and applied to new plans."
- Click Plan a Route to continue.

## 1:10–1:40 — The demo trip

- Type "Chic" in Origin and pick "Chicago, Illinois, United States" from
  the suggestions; type "Denv" in Destination and pick Denver the same way.
  Departure is tomorrow 8 AM and load is 42,000 pounds by default.
- "Origin and destination start empty, and city suggestions appear as I
  type. I will plan Chicago to Denver."
- Click Find Routes, wait for the comparison, then point at the three
  route cards: distance, drive time, arrival, average
  risk, and the coloured bar showing miles by risk level.
- "Route 1 is recommended, and the app explains why. Here the risk is tied,
  so the shorter travel time wins. If one route had fewer severe-weather
  miles, that would win first."

## 1:40–3:00 — Map and checkpoints

- Show the three routes on the map, recommended route thicker.
- Click a checkpoint dot: "Every 50 miles on this long trip there is a
  checkpoint. The popup shows the estimated arrival time at that point, and
  the wind, rain, and snow forecast for that exact hour. The colour is the
  risk level."
- Click a different route card: map emphasis and checkpoint table change.
- Scroll to the checkpoint table: "The same data in table form, mile by
  mile, including any load rule that was applied."

## 3:00–4:00 — Heatmap and slider

- Drag the slider from 0 to 48 hours slowly.
- "This is the weather heatmap along the whole trip corridor. The slider
  moves the forecast from departure time up to 48 hours later. All 49 hours
  are calculated in one backend response, so the slider is instant and never
  reloads data."
- Toggle the heatmap off and on.

## 4:00–5:30 — How the logic works

- "Weather is sampled at each checkpoint using the truck's estimated arrival
  time, not the departure time. That is the most important detail."
- "Risk uses the exact thresholds from the brief: wind, rain, and snow, plus
  the load rules. For example, wind of 45 to 54 miles per hour with a load
  over 30,000 pounds becomes No Travel."
- Change the load weight to 10,000 and re-run, then back to 42,000, to show
  the input is live. (If weather is calm everywhere, say: "Today the weather
  is calm on all routes, so the levels stay Low. The rules are covered by
  unit tests, which I will show now.")
- "Routes are ranked by fewest No Travel miles first, then fewest Severe
  miles, fewest High miles, lowest average risk, and finally shortest time.
  Missing weather data is shown as Unknown, never assumed safe."

## 5:30–7:00 — Code and tests

- Show the repo structure briefly: `risk.py` pure logic, `services.py` API
  clients, `planner.py` orchestration, React components.
- "The risk logic is a pure module with no network code, so I could test
  every threshold boundary: 25, 35, 45, 55 miles per hour, the rain and snow
  limits, and both load rules including exactly 30,000 and 40,000 pounds."
- Run or show the test result: 29 tests passing.
- "Routing comes from OSRM, weather and city suggestions from Open-Meteo. Both are free and
  need no API key, and units are requested in miles per hour and inches to
  match the brief exactly."

## 7:00–7:40 — Limitations and close

- "Known limitations: the routing profile is for cars, so truck times are
  optimistic, and checkpoint times assume a constant average speed. In
  production I would use a truck routing profile and add rest-stop planning."
- "Thank you for reviewing my work. I am happy to explain any part in more
  detail."

## Recording tips

- IMPORTANT free-plan limit: Loom Starter (free) stops each recording at
  5 minutes, which is too short for this script. New Loom workspaces get a
  14-day Business + AI trial with no card required and no recording length
  limit — start that trial before recording, and do NOT add a payment
  method, so it simply downgrades to free afterwards with no charge.
  Before recording, confirm the timer does not show a 5:00 countdown.
- Record at 1080p if possible, browser zoom 100%, close other tabs.
- Do one practice run; if you make a small mistake, keep going.
- Check the hosted link opens and loads before recording (free hosting can
  sleep; open it once a minute before).
- Keep it under 10 minutes. Around 7 minutes is ideal.
