# ArogyaMitra

Offline-first AI & voice health-worker companion for ASHA and ANM field teams.

## Online + Offline Working Modes

- **Online mode**: Served by Node ([server.js](server.js)), providing `/api/assistant` powered by **Gemini** (`GEMINI_API_KEY`) and/or **OpenAI** (`OPENAI_API_KEY`), including microphone audio transcription (`MediaRecorder`) and spoken replies (`speechSynthesis`).
- **Offline mode (PWA + IndexedDB)**: [public/sw.js](public/sw.js) precaches the web app shell and static assets so the app loads offline, household/visit/note records persist locally in IndexedDB, and the AI Health Assistant automatically switches to the local danger-sign & protocol engine when offline.

## Protocol Library — SSBSK 2026

The local Protocol Library contains source-linked, offline-searchable summaries paraphrased from the user-provided **Samagra Shishu Bal Swasthya Karyakram (SSBSK) — Operational Guidelines 2026** PDF.

Current reference categories include:

- Maternal and postnatal care, including maternal danger signs and postpartum mental-health support.
- Essential newborn care, newborn danger signs and at-risk newborn criteria.
- Young-child danger signs and at-risk young-child criteria.
- ASHA home-visit schedules from birth to 36 months.
- Breastfeeding, complementary feeding, nutrition and Kangaroo Mother Care.
- Nurturing care, growth and early childhood development.
- WASH, safe sleep, child safety, immunization and referral linkages.
- Climate-sensitive counselling for mothers and babies during heatwaves and high temperatures (SSBSK Annexure 7).

Each section stores the source document, section/table/figure reference, printed page number(s), source year and review status. Search runs against the local TypeScript dataset, so it remains available offline.

**Clinical safety status:** These are government-guideline-derived summaries, not a clinically validated decision-support system. They do not replace the complete guideline, state/local instructions, clinical training or qualified assessment. Danger-sign keyword rules are not diagnostic, do not reliably understand negation or every language variation, and must not be used to rule out illness. Medicine doses and prescriptions remain out of scope.

Before clinical deployment, the content and danger-sign mappings must be reviewed and approved by qualified MoHFW/NHM/state programme clinical reviewers. Keep the original guideline available to users and update the summaries whenever the source guideline changes.

## Deployment readiness and important limitations

This repository is currently a **pre-production prototype**, not a clinically approved patient-record system.

- Household, visit, note and chat records are stored in the user's browser using IndexedDB. They are not encrypted by this application and are not automatically backed up to a server.
- User authentication, role-based access control, multi-device access, and an audited patient-record service are not implemented.
- The cloud sync endpoint is deliberately disabled until authenticated access is implemented. Do not configure a sync endpoint as a workaround.
- The current Render Blueprint uses the free service plan. Review the hosting plan, availability, monitoring and recovery requirements before any real-world rollout.
- Online assistant requests may send the question, recent chat context, and voice audio/transcripts to the configured Gemini or OpenAI provider. Do not enter patient names, Aadhaar numbers, phone numbers, addresses, or other identifying health information.
- SSBSK summaries and keyword rules are government-guideline-derived but have not been clinically validated. They must not be used as a standalone diagnostic or treatment decision system.

### Required before real-world clinical deployment

1. Obtain review and written approval of every protocol summary, source reference, danger-sign rule and translation from qualified MoHFW/NHM/state clinical reviewers.
2. Implement authentication, role-based authorization, session security, and appropriate consent and privacy notices.
3. Design an approved server-side data store with encryption in transit and at rest, access controls, audit trails, retention/deletion policies, backups and tested recovery.
4. Complete privacy, legal, threat-model, dependency, penetration and security testing for the deployment environment.
5. Add monitoring, alerting, incident response, operational ownership and a supported hosting plan.
6. Validate the complete application with frontline workers and the relevant state programme team before entering real patient data.

Passing automated tests does not establish clinical safety or regulatory compliance.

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
