# climate-dashboard

A lightweight React dashboard for Home Assistant climate and alert data, intentionally tuned for a wall-mounted Amazon Fire 7 tablet (7th/9th gen) at a 600x1024 portrait viewport.

## Environment variables

Set these before starting the app or building it:

- `VITE_HASS_URL` - Home Assistant base URL
- `VITE_HASS_TOKEN` - Home Assistant long-lived access token
- `VITE_ENABLE_HOT_TUB` - optional flag to show the hot tub panel (`true`, `1`, `yes`, or `on`). Defaults to hidden.

For local Vite development, these can come from your shell environment.

## Scripts

- `npm start` or `npm run dev` - start the Vite dev server
- `npm run build` - create the production bundle in `build/`
- `npm run preview` - preview the production bundle locally
- `npm run lint` - run ESLint across the app source
- `npm run docker-build` - build the generic Nginx image for GHCR or local container use
- `npm test` - run the Vitest suite once
- `npm run test:watch` - run tests in watch mode

Run a single test file with:

```bash
npm test -- src/components/Dashboard.test.jsx
```

## Architecture

- `src/App.jsx` composes the app shell, global styles, error boundary, entity provider, toast layer, and dashboard.
- `src/hooks/useSubscribe.jsx` requests just the displayed sensors via `subscribe_entities`. `src/lib/sensors.js` lists the entity IDs and applies state changes. Add any new dashboard sensors there.
- `src/hooks/useHassState.jsx` and `src/hooks/useToasts.jsx` are the main read APIs used by the UI.
- `src/Dashboard.jsx`, `src/components/Levels.jsx`, `src/components/Wind.jsx`, and `src/components/Toasts.jsx` render the display using hard-coded Home Assistant entity IDs.
- The pool panel has been removed from the UI. The hot tub panel remains implemented but is hidden unless `VITE_ENABLE_HOT_TUB` is enabled.

## Display behavior

The updated layout is the default. Tap the sliders icon beside **Outside** and choose **Classic layout** to restore the previous design. In Classic, tap the sliders beside outdoor humidity and choose **Updated layout** to switch back. The choice is saved in the current browser. If storage is blocked, it lasts until reload. Switching layouts keeps the Home Assistant connection and history in place.

The updated display shows low and high temperatures from the original readings. The outdoor and main floor graphs use the same vertical scale. All five graphs cover the last 24 hours and leave known gaps blank. “Partial” means the displayed range only covers available readings. With too little history to draw a line, the current reading remains visible.

The default panel layout and optional hot tub row both fit the 600×1024 tablet. Wider landscape displays show the two climate panels side by side. Short screens can scroll. The Latin variable font is self-hosted in `public/fonts/` (Fontsource Noto Sans 6.0.1, SIL OFL).

An em dash means a reading is missing or unavailable. During outages the display keeps the last readings and freezes the 24-hour trends. The connection notice shows the last received update when available. Network failures retry with exponential backoff up to 30 seconds. An authentication failure requires correcting the credentials and reloading. The connection notice clears on a fresh sensor snapshot.

## Deployment

`npm run build` writes the static bundle to `build/`, and the Docker image serves that directory from Nginx using `buildconfig/nginx.conf`.

### GitHub Container Registry

This repo includes `.github/workflows/docker-publish.yml` to build the Docker image in GitHub Actions and publish it to:

`ghcr.io/cbulock/climate-dashboard`

The published image is generic: GitHub does **not** need Home Assistant secrets to build it.

At container startup, Nginx writes `/runtime-config.js` from these runtime environment variables:

- `VITE_HASS_URL`
- `VITE_HASS_TOKEN`
- `VITE_ENABLE_HOT_TUB` (optional)

Example:

```bash
docker run -d -p 8080:80 \
  -e VITE_HASS_URL=https://homeassistant.example.com \
  -e VITE_HASS_TOKEN=your-long-lived-token \
  -e VITE_ENABLE_HOT_TUB=false \
  ghcr.io/cbulock/climate-dashboard:latest
```

On pull requests, the workflow performs a Docker build without pushing the image. On pushes to `main`, tags matching `v*`, or manual dispatch, GitHub publishes the image to GHCR with branch, SHA, tag, and `latest` tags where appropriate.
