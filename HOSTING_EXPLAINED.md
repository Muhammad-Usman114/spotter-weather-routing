# Hosting Explained — Interview Prep

## Where is it hosted?
Both the frontend and the backend are hosted together on **one free Render web service**
(Docker runtime). One hosted link serves the whole app. There is no separate
Vercel/Netlify frontend in the final setup.

## How does it work, step by step?
1. Code lives on GitHub: `Muhammad-Usman114/spotter-weather-routing`.
2. Render is connected to that GitHub repo. `render.yaml` in the repo tells
   Render: free plan, Docker runtime, build the included `Dockerfile`,
   `DJANGO_DEBUG=false`.
3. The `Dockerfile` is multi-stage:
   - Stage 1 (Node 20): installs frontend packages and runs `npm run build`,
     producing the static React build (`dist/`).
   - Stage 2 (Python 3.12): installs Django/DRF/Gunicorn from
     `backend/requirements.txt`, copies the backend, and copies the built
     React `dist/` into the image.
4. The container starts Gunicorn: `gunicorn config.wsgi:application
   --bind 0.0.0.0:$PORT`. Render provides the `PORT` environment variable.
5. Django serves everything from the same origin:
   - `/api/...` → Django REST Framework endpoints (plan, health).
   - `/`, `/assets/...`, `/images/...` → the built React app and its files.
   Because frontend and API share one origin, there is no CORS or separate
   API URL configuration in production.
6. Every push to the GitHub repo triggers Render to rebuild and redeploy
   automatically (auto-deploy).
7. Verify after deploy: open the service URL, then
   `<service-url>/api/health/` should return `{"status": "ok"}`.

## Database?
The backend is stateless: it computes routes/weather risk per request and
persists nothing, so no production database is needed. Trip history is kept
in the browser's localStorage. (SQLite default exists only to keep Django
happy; nothing is stored in it.)

## External APIs
No API keys anywhere: OSRM for routing, Open-Meteo for geocoding + weather
forecast, OpenStreetMap/Leaflet for map tiles. All called server-side or
client-side over HTTPS.

## Free-tier limitation (say it honestly if asked)
Render free services sleep when idle, so the first request after a quiet
period can take ~30–60 seconds (cold start). After that it responds
normally. For production I would use a paid always-on instance or a
container platform with autoscaling, plus a managed Postgres if persistence
were needed.

## 30-second interview answer
"I hosted the whole app as a single Docker service on Render's free tier.
The Dockerfile builds the React frontend with Node, then copies that build
into a Python image where Gunicorn serves Django. Django serves the API
under /api and the built React app at the root, so one link hosts both
frontend and backend with no CORS setup. Render is connected to my GitHub
repo through render.yaml, so every push rebuilds and redeploys
automatically. The backend is stateless and uses keyless public APIs —
OSRM for routing and Open-Meteo for weather — so no secrets or database
are needed for the demo."
