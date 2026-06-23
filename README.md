# SciOly Build Lab

Cross-platform app for Science Olympiad build-event prep: member accounts, Mock Meet scoring, evidence-backed build logs, order requests, officer dashboards, Gemini coaching, and Sheets-ready exports.

SciOly Build Lab helps the team track real build progress even when members cannot attend every in-person checkpoint or meeting. Members use it to practice, submit evidence-backed results, request parts, and learn from their testing history, while build officers use the same record to spot trends, coordinate support, and make more confident roster decisions. It replaces scattered updates and guesswork with a shared, accountable view of who is building, testing, and improving.

## Where the app lives

All app code is in this folder.

| What | Where |
|------|--------|
| **App entry** | `App.tsx` (uses `src/app/navigation/RootNavigator`) |
| **Rules data** | `rules/*.json` |
| **Types** | `src/types/rules.ts`, `src/types/domain.ts` |
| **Theme** | `src/theme/themes.ts`, `src/theme/ThemeProvider.tsx` |
| **Navigation & tabs** | `src/app/navigation/RootNavigator.tsx` |
| **Shared app state** | `src/app/state/AppDataContext.tsx`, `src/app/state/exportRows.ts` |
| **Member auth** | `src/modules/auth/AuthScreen.tsx` |
| **AI Coach** | `src/modules/coach/AiCoachScreen.tsx`, `server/gemini-server.mjs` |
| **Mock Meet** | `src/modules/mockMeet/MockArenaScreen.tsx`, `ResultEntryScreen.tsx`, `ScenarioGenerator.tsx` |
| **Builder Log** | `src/modules/logbook/LogbookScreen.tsx`, `regression.ts`, `evCalibration.ts` |
| **Order requests** | `src/modules/orders/OrderRequestScreen.tsx` |
| **Team messages** | `src/modules/messages/MessagesScreen.tsx` |
| **Officer console** | `src/modules/officer/OfficerDashboardScreen.tsx` |
| **Hardware** | `src/modules/hardware/useStopwatch.ts`, `haptics.ts`, `sensors.ts` |

## Run on this PC

```bash
cd olympiad-builder
npm install
npm run dev
```

Then open the URL in your browser: http://localhost:8081

If you accidentally open http://localhost:8181, the dev script redirects it to 8081.

If you prefer separate terminals, run the Gemini coach server in one terminal:

```bash
npm run ai
```

And Expo web in another:

```bash
npm run web -- --port 8081
```

## Demo accounts

- `alex.rivera` / `build123`
- `priya.shah` / `build123`
- `morgan.officer` / `officer123`

The owner/admin login is intentionally not displayed on the public sign-in screen.

## Build the public site

The production export is generated in `dist/` and includes GitHub Pages routing files.

```bash
npm run build:web
npm run preview:web
```

Open the preview URL printed by the command. Its base path is derived from the package name by default, or from `EXPO_PUBLIC_BASE_URL` when that variable is set.

## Publish with GitHub Pages

1. Create a GitHub repository and place this project at its root.
2. Use `main` as the default branch.
3. In the repository, open **Settings > Pages** and choose **GitHub Actions** as the source.
4. Push to `main`. The workflow in `.github/workflows/deploy-pages.yml` type-checks, exports, and deploys the app.
5. The expected project-site URL is `https://<github-user>.github.io/<repository-name>/`.

The Expo base path is calculated from GitHub's `GITHUB_REPOSITORY` value, so assets continue to work when the repository is renamed.

### Hosted Gemini configuration

GitHub Pages is static and cannot safely run `server/gemini-server.mjs` or hold `GEMINI_API_KEY`. Deploy that server to an HTTPS Node host, then create this GitHub Actions repository variable:

| Variable | Value |
|---|---|
| `EXPO_PUBLIC_AI_BASE_URL` | Public HTTPS URL of the deployed Gemini server, without a trailing slash |

Never add `GEMINI_API_KEY` as an `EXPO_PUBLIC_*` variable. Public variables are bundled into browser JavaScript. Store the Gemini key only in the backend host's secret manager.

The optional tournament countdown uses `EXPO_PUBLIC_NEXT_TOURNAMENT_DATE` in ISO 8601 format. When it is absent or expired, the app presents a clean schedule-pending state instead of a zeroed countdown.

## Public preview boundaries

The GitHub Pages version is a polished frontend preview. Authentication and app data currently live in memory, so refreshing resets newly entered accounts, logs, messages, and orders. Real member deployment requires a database-backed authentication service and authorization rules. Officer/admin permissions are enforced in the current app state, but client-only data is not a security boundary.

## Features

- **Member sign in/sign up:** each run is tied to a member account and registered build events.
- **Username accounts:** first name, last name, username, password, and personal email for updates.
- **Mock Meet:** generated scenarios, timed practice, scoring forms, video evidence, optional partner names, and approximate dimension verification metadata.
- **AI Coach:** Gemini-powered member chat that reads the selected event, recent logs, order history, and approved resources.
- **Messages:** officers can send app messages to all members, an event group, or one member, with email delivery queued for a future provider.
- **Logbook:** per-member scored logs, AI-style diagnostics, evidence status, and CSV export rows.
- **Orders:** readable parts requests with event, vendor, link, priority, cost, and justification.
- **Officer console:** roster effort summaries, event coverage, recommended Sheet tabs, member summary CSV, and run log CSV.
- **Scoring:** 2026 rule logic for build-event score calculations.
- **Calibration utilities:** regression helpers for future target-setting workflows.
