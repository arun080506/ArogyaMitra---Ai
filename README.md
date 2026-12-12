# ArogyaMitra

Offline-first AI & voice health-worker companion for ASHA and ANM field teams.

## Online + Offline Working Modes

- **Online mode**: Served by Node ([server.js](server.js)), providing `/api/assistant` powered by **Gemini** (`GEMINI_API_KEY`) and/or **OpenAI** (`OPENAI_API_KEY`), including microphone audio transcription (`MediaRecorder`) and spoken replies (`speechSynthesis`).
- **Offline mode (PWA + IndexedDB)**: [public/sw.js](public/sw.js) precaches the web app shell and static assets so the app loads offline, household/visit/note records persist locally in IndexedDB, and the AI Health Assistant automatically switches to the local danger-sign & protocol engine when offline.

## Local Development

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and add `GEMINI_API_KEY` or `OPENAI_API_KEY` (optional — works in offline local mode without a key).
3. Start the API server: `npm run server`
4. Start the Vite frontend: `npm run dev`

## Deploy on Render

This repository includes [render.yaml](render.yaml) configured as a **Node Web Service** (`npm ci && npm run build` -> `npm start`) so a single Render service serves both the PWA frontend and the `/api/*` backend over HTTPS:

1. In Render, choose **New + -> Blueprint** (or **New Web Service**) and connect `https://github.com/arun080506/ArogyaMitra---Ai.git`.
2. Render automatically picks up:
   - **Build Command**: `npm ci && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. In Render **Environment**, set either `GEMINI_API_KEY` or `OPENAI_API_KEY` (never expose API keys in `VITE_` variables).
4. Once deployed, open the HTTPS URL once while online so the Service Worker caches the app for offline field use.

## Optional Turso Database Setup

1. Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in `.env` or Render Environment.
2. Run `npm run migrate`.
3. Check `GET /api/health`. Cloud record sync (`/api/sync`) remains disabled until worker authentication is implemented.
