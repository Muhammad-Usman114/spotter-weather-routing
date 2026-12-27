# Submission checklist

Spotter asks for three links in the Teamtailor form: GitHub code, Loom
video, hosted version. Do these in order.

## 1. GitHub repository

- [ ] Repo: https://github.com/Muhammad-Usman114/spotter-weather-routing
      (public). Open it in a private/incognito window and confirm the README
      renders and no `.env`, `.venv`, or `node_modules` was committed.
- [ ] Truck photos are embedded in the frontend bundle
      (`frontend/src/truckImages.js`), so no separate image upload is needed
      for the hosted app to show them.

## 2. Hosted version

- [ ] Render only (one free service for frontend + backend): log in to
      Render, New + -> Blueprint (or Web Service) -> connect GitHub ->
      select `Muhammad-Usman114/spotter-weather-routing` -> Apply/Create.
      `render.yaml` is detected automatically and builds the included
      Dockerfile. No Vercel/Netlify account needed, do not create one.
      Wait for the first deploy, then open
      `https://<service>.onrender.com/api/health/` and confirm `{"status":"ok"}`.
- [ ] Open the hosted link in incognito: Dashboard should load with an
      honest empty state, Plan a Route origin/destination start empty and
      show city suggestions as you type (try "Chic" and "Denv", pick from
      the dropdown, Find Routes should give 3 routes), and
      Route Comparison / Weather Map
      (heatmap slider) / Trip History / Settings all open from the sidebar.
      Truck images on Dashboard and in the sidebar must be visible.
      (First load after idle can take ~30–60s on Render free tier.)
- [ ] Test one more trip yourself, e.g. Dallas, TX → Kansas City, MO, and
      drag the 0–48h slider.

## 3. Loom video

- [ ] Follow `LOOM_SCRIPT.md` (about 7 minutes, must be 5–10).
- [ ] Set the Loom link sharing to "anyone with the link".
- [ ] Watch the first 30 seconds to confirm audio and screen are clear.

## 4. Submit

- [ ] Paste the three links into the Teamtailor form from Ena's email:
      GitHub repo, Loom video, hosted version.
- [ ] Submit **before** the 4-day deadline from the assessment email.
- [ ] Screenshot the confirmation page for your records.

## Safety reminders

- Never pay any fee, and never share bank details, CNIC, or passwords at any
  stage. The $100 bonus is only due if you pass the additional evaluation
  and reach the final interview — confirm how it is paid before sharing any
  payment details, and only through a method you trust.
- The code is copyrighted to you (see README license note). Submitting the
  repo link is for evaluation; you are not transferring ownership.
