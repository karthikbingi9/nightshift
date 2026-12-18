# NIGHTSHIFT

Practice a production outage in your browser. Start with a broken checkout route, follow the logs, edit the simulated Nginx config and verify the service from the customer side.

![A smoked-glass server stack above a city at night](public/nightshift.webp)

## Quick start

Use Node.js 24 and npm. The default application needs no API key or cloud account.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Choose **Accept Incident** to enter the first simulation or **Challenges** to choose a lab and mode.

```sh
npm test
npm run build
npm run preview
```

The test suite uses the built-in Node test runner. The build checks TypeScript and creates the static site in `dist/`. Serve the contents of that directory at the origin root using any static host. The application uses hash routes and includes local fonts and artwork. A production web server only needs to serve the assets.

## Using the simulator

- **Practice** has no time limit. **Timed** gives you ten minutes of active lab time. **Interview** hides hints and command suggestions.
- The simulator is a finite, in-memory model. Commands never run on your computer or contact the servers they name. Do not enter real credentials.
- Start with `help`, **Commands**, **Logs** or an infrastructure node. Use the up and down keys for history and Tab to complete a prefix. Use **Config** or `nano <path>` inside a lab with an editable file. Save with Ctrl/Cmd + S.
- Run a probe through the service entry point with `curl http://localhost/health` or select **Verify service**. Checking the application socket alone does not qualify.
- Open **Preview** to check a simulated storefront. Use **Observer** to switch to the monitoring host and `exit` to return. Ctrl/Cmd + K opens the navigation palette.
- For a three-dimensional view, select the glass rack on the home screen. Pause or drag the model and select a tier.
- **Profile** includes progress, settings, skill mastery, activity, badges and recovery reports. **Leaderboard** ranks your own runs. Replay the recorded steps by opening a result. Reports explicitly identify the exercise as a simulation.

## Labs

| Difficulty | Incidents |
| --- | --- |
| Beginner | Nginx 502, full disk, stopped container, port mismatch, broken systemd unit |
| Intermediate | Jenkins checkout, MySQL migration, CPU saturation, port mapping, security group |
| Advanced | CrashLoopBackOff, failed rollout, exhausted pool, health check mismatch, cascading outage |

The daily challenge rotates at midnight UTC through these 15 scenarios. The learning center includes 12 short guides with self-checks and linked labs. Simulated metrics and orders are illustrative. The command interpreter accepts a training subset of Linux and infrastructure tools. For configuration challenges, preserve unrelated settings and edit only the relevant directive.

Browser storage keeps sessions, saved file edits, completed lessons, preferences and the latest 100 runs under `nightshift-labs-v1`. Unsaved editor drafts are local to the open lab. Clearing site data clears progress. The best score for each incident in saved history counts toward career XP, so replaying a lab does not stack points.

## Optional local Gemini mentor

AIZEN provides three levels of local hints in the default build. To additionally enable live questions on a development computer, create an ignored `.env.local` containing `GEMINI_API_KEY` and `GEMINI_MODEL` with a valid key and a model ID available to your account. Restart the dev server and open it through localhost. Never put the key in a VITE-prefixed setting. Do not commit environment files.

The local Node middleware handles same-origin requests from localhost, caps request size, and limits calls to eight per minute. When **Ask AIZEN** is used, the question, lab context and up to five recognized simulated commands and result categories are sent to Gemini. Provider charges may apply. The adapter uses [generateContent](https://ai.google.dev/api/generate-content). The static deployment keeps AIZEN in local mode. The optional adapter is for local development and has no public authentication layer.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/incidents.ts` | Fifteen fixtures, diagnostic evidence, repair sequences and prevention notes |
| `src/engine.ts` | Simulated filesystem, command handler, config checks, hints and scoring |
| `src/progress.ts` | Session persistence, achievements and report downloads |
| `src/main.tsx` | Routing, session timer and application state |
| `src/ui.tsx`, `src/rack.tsx` | Landing page, accessible dialogs, telemetry and CSS 3D inspector |
| `src/lab.tsx` | Terminal, editor, topology, preview and incident timeline |
| `src/pages.tsx` | Challenge library, lessons, profile and local rankings |
| `server/mentor.mjs` | Optional server-side Gemini integration |
| `tests/` | Recovery paths, failed changes, saved state, modes and mocked mentor tests |

To add a lab, define its fixture in `src/incidents.ts`, implement new diagnostic responses and validation in `src/engine.ts`, and adjust the progression and daily rotation if the set grows. The generic recovery test visits every fixture.

The interface uses React, TypeScript, Vite, Lucide, SVG charts and custom CSS. The hero is a prerendered illustration. The interactive rack uses six transformed faces per layer. Bundled font and dependency notices are under `public/licenses/`.

