<div align="center">

<img src="icon.svg" width="96" alt="FORGE">

# FORGE

**Personal workout program, meal plan and gym log in one offline-first PWA.**

English · [Русский](README.ru.md) · [Changelog](CHANGELOG.md#english)

[Open FORGE](https://feadal.github.io/forge/) · Russian interface · Install on iPhone or Android

<img src="screenshots/train.png" width="190" alt="Paper workout screen"> <img src="screenshots/nutrition.png" width="190" alt="Daily nutrition and macros"> <img src="screenshots/progress.png" width="190" alt="Progress and personal records"> <img src="screenshots/ask.png" width="190" alt="Ask assistant">

[Rest timer](screenshots/rest.png) · [Notification settings](screenshots/notifications.png)

Screenshots use a fictional example profile.

</div>

## Latest update · v2.6.1

- Switching tabs no longer saves the entire profile. Simultaneous edits trigger a warning when a stale write is rejected.
- Deleting a profile clears unsent drafts and images. Ask distinguishes exercise variants and keeps adapted exercises without matching videos text-only.
- New plans redistribute available exercises when a day would be empty. Existing plans skip empty days and keep their original history.

### Exercise constructor · v2.6.0

- Exercise constructor on the workout card and program view: replace an exercise for a single session or remaining eligible weeks. Alternatives account for target muscle, training goal, experience, available equipment, health restrictions and duplicates.
- Recalculates reps, working sets and rest/warm-up type; preserves the planned target-muscle set budget (an estimate, not guaranteed physiological equivalence). Logged sets and completed days are not changed, and loads are not copied between different exercises.
- Restoring the original exercise is possible. Rebuilding the whole program from training settings resets individual replacements after confirmation. The constructor and saved choices work offline.

## v2.5.1

- Clarified the combined crustacean and mollusc exclusion: fish is a separate choice. Existing selections are preserved, with a visible reminder for profiles that only selected shellfish. Always check ingredient labels and possible allergen cross-contact.
- FORGE 2.5 includes 58 exercise guides with optional offline downloads, reversible warm-up skipping, typed workout durations and an estimated energy expenditure breakdown. [Release notes](https://github.com/feadal/forge/releases/tag/v2.5.1).

## Maintain fitness

- Select **Maintain fitness** in the training goal questionnaire or Settings → Training → Goal. It produces fewer working sets, keeps a stable plan for all eight weeks and does not require adding weight or a peak week. Aim to keep customary working weights with 2–3 reps in reserve.
- Nutrition defaults to maintenance calories unless a separate nutrition goal was selected. Existing workout history is preserved. [Goal selector](screenshots/maintenance.png).
- The reduced-volume approach draws on [Exercise dosing to retain resistance training adaptations](https://pubmed.ncbi.nlm.nih.gov/21131862/). Needs vary with age, experience and recovery.

## Kettlebell and mobile layout

- Select **Kettlebell** in the equipment questionnaire or Settings → Training → Gym. There are 16 new exercises, including goblet squats, reverse lunges, presses, rows, swings and Romanian deadlifts. A single kettlebell is enough; the generator respects listed equipment, experience and limitations. The weight step is 2 kg, and the illustration scales with load.
- The bottom navigation and rest controls occupy their own space instead of overlaying the page. Other sections use a compact rest timer; Ask has a separately scrolling conversation and a composer that stays above the timer. Existing training data and background Web Push subscriptions are unchanged.
- [Kettlebell example](screenshots/kettlebell.png) · [Ask during rest](screenshots/ask-rest.png).

## Paper · December 2026

- A consistent Paper design across **Workout, Nutrition, Progress and Ask**, with light/dark themes, clear cards and larger controls.
- Switch exercises from a selector or the full list, see today's set progress, adjust weights and reps with +/− or the numeric keypad. Dumbbells grow visually with weight; pull-ups use a wide-grip wall-mounted bar.
- Nutrition now shows the daily calorie target, macro energy distribution, meal cards and a quick link to estimate a dish from a photo.
- Progress shows total sessions, working sets and volume, personal records, a strength chart and recent workout history.
- Ask has suggested questions, an updated chat layout and a photo composer.
- **Opt-in background rest notifications** work with the app minimized or the phone screen locked: a separate Web Push service schedules the alert. Tested on iPhone. The existing installation and training history are preserved.

See the [full release notes](CHANGELOG.md#english).

## Features

| Area | What FORGE does |
| --- | --- |
| Personal program | A nine-screen questionnaire generates an eight-week cycle with a suitable split, training volume, exercises and progression. It accounts for experience, goal, time, equipment and reported limitations. |
| Workout log | Prefills weights and reps from previous sets or weeks; tracks warm-ups, working sets, drop sets and sets to failure; suggests starting weights and draws the equipment/load. |
| Rest & recovery | Configurable timers for compound, isolation, warm-up and individual exercises; +30 seconds, skip, wake-lock when supported, in-app chime and optional background notification. |
| Progress | Workout duration, volume and personal records; estimated one-rep max (including body weight for pull-ups and dips), eight-week charts and session history. |
| Nutrition | Calorie and macro targets, daily menu with portions, allergen groups and individual food exclusions, different menus and nutrition settings. |
| Ask | Online questions about technique, workouts, nutrition and recovery; approximate meal/photo calorie and macro estimates. |

Exercises are filtered for reported physical limitations. Warning symptoms in the questionnaire prompt the user to consult a doctor first.

## Install and update

Open [feadal.github.io/forge](https://feadal.github.io/forge/).

- **iPhone:** Safari → Share → Add to Home Screen.
- **Android:** Chrome → menu → Install app / Add to Home screen.
- First launch requires internet. Once cached, the program, workout log, local timer, nutrition and progress work offline. Ask and Web Push require a connection; anonymous install pings are also online-only.
- Updates are delivered by the service worker when online. Keep the existing installation; do not delete the app or clear its site data to update it. Reopen if the old interface is still displayed.

### Background rest notifications

1. Open installed FORGE, then **Settings → Rest → Enable notifications** and accept the system permission.
2. Tap **Test · 10 s**. Wait until FORGE confirms that the alert is scheduled, then lock the phone or minimize the app.
3. A system notification tells you to start the next set. Its sound follows the phone's notification, volume and Focus settings.

On iPhone this requires a Home Screen web app on iOS 16.4 or newer; other browsers need Push API support. The phone must be powered on and reachable online for timely delivery. With no network, the ordinary local timer still works, but background alerts are not guaranteed. You can turn notifications off in the same settings. The in-app chime remains available.

## Privacy and data

No accounts are required. The profile, program, nutrition and training history are stored locally under `forge_v2` in `localStorage`; clearing site data removes them. There is no cross-device synchronization. A local IndexedDB entry stores only a revision identifier to coordinate writes across windows. The current tab is remembered in sessionStorage.

Three features use the network:

- **Ask (`POST /`):** after consent, the question, optional JPEG, up to six recent chat messages, goal and current exercise context are sent to the configured proxy. It tries Google Gemini and Cloudflare Workers AI models in the order configured, using fallbacks if a provider is busy or quota is exhausted. The full training history and profile are not sent. Chat is held in memory; the assistant can be disabled in Settings.
- **Install statistics (`POST /ping`):** a random installation ID and whether a program exists are sent once per Moscow calendar day and again on the day a program is created. D1 stores the ID, first/last active day, active days, program-ready flag/date, plus daily aggregate successful Ask counts. The ID is also kept in a site cookie to help avoid duplicate counting when installing from Safari; it accompanies requests for site files. This is installation activity, not named user accounts. `/stats` is password-protected.
- **Rest notifications (`POST /key`, `POST /timer`):** only after opt-in. The separate Worker receives a random timer token, revision, remaining time and the browser's push endpoint. It stores the endpoint temporarily for scheduling; cancellation or completed delivery clears it, retaining only an ordering marker for about an hour. Pushes contain no workout/profile content; the service worker supplies the fixed message. Provider acceptance does not guarantee delivery at an exact second.

### Abuse protection

CORS is not authentication; FORGE is an account-free PWA. Global rolling minute / UTC daily limits: Ask 9/120, ping 60/4000, timer 120/6000. Each source gets a smaller allowance (Ask 3/20, ping 6/50, timer 20/300); daily HMAC pseudonyms are cleared on rollover, and raw IPs are not stored. The public VAPID key has an independent regional source limit of 8/minute and uses no Durable Object. Regional edge limits and short-circuiting known global cooldowns reduce Durable Object load, but an anonymous distributed flood can still exhaust shared account/provider quotas. Install counts are approximate. Stats login uses an address limit independent of public APIs, the STATS_KEY secret (configure a strong random password), signed random sessions with 7-day server-enforced expiry, and CSP. Rotate STATS_KEY if a session is compromised.

### Training and nutrition refinements

- Choose muscle gain and strength together for the hybrid program, or one of the distinct fat-loss/maintenance modes. Training duration accepts 20–180 whole minutes, and the generator scales its session budget.
- Set entry is limited to 0–500 kg and 1–200 reps (data-entry limits, not recommended loads). Explicit values continue when the keypad is reopened; suggested values are replaced, and Clear is available. Warm-ups can be skipped and restored without counting them as completed sets. The active exercise includes direct 3D guidance.
- The estimated average TDEE separates BMR, NEAT, EAT and TEF. Optional manually entered average steps outside training replace the lifestyle NEAT estimate; planned training minutes and frequency estimate EAT. No phone or Health data is read. The estimate is not a measurement.
- Major allergen groups and individual catalogue foods can be excluded. Always check ingredient labels and cross-contact; the app does not guarantee allergy-safe meals. Adult calorie targets and menus are not generated for users under 18.

## Architecture

```text
Questionnaire ──→ engine.js (training) ──┐
             └─→ nutrition.js (menu) ───┼─→ ui.js → localStorage (forge_v2)
                                       └─→ workout, nutrition, progress
                                                │
                  Ask + anonymous ping ────────┼─→ forge-ask → Gemini / Workers AI + D1
                  Optional rest timer ──────────┴─→ forge-rest → Durable Object alarm → Web Push → sw.js
```

The frontend is vanilla HTML/CSS/JavaScript with no runtime framework. `src/build.sh` inlines the CSS and scripts into one `index.html`. The service worker caches the app shell and static assets, attempts network navigation first, and falls back to the cached application offline. It also handles incoming push notifications and opens the app when tapped.

### Exercise guides

Exercise details can play a guide with the assistant disabled. Technique questions in Ask include a player with tracked joints, speed control and an expanded view. A replacement answer can include up to three exercise choices. The host receives requests for the selected MP4 and tracking JSON. The app caches these files separately from the shell. Settings can download the current program or the full library and clear downloads. Browser storage may be reclaimed. New AI replies require a connection.

To regenerate assets from a Blender export, run `node tools/import-guides.cjs ../forge-3d/v3-library` and rebuild. For media upgrades, version the media paths and cache together. Run `node tests/guides.mjs` and `python3 tests/guides.py` with Playwright for routing, player and offline tests. Browser tests use a local mock. Deploy the Ask worker and then the shell including `guides/v32/`. Text-only replies from older workers still support local matching.

## Evidence behind the rules

- 10 to 20 hard sets per muscle per week, with each muscle trained twice a week: Schoenfeld's meta-analyses.
- Exercises loaded at long muscle lengths come first: Maeo, 2023.
- Protein at 1.6 to 2.2 g per kg of body weight: the ISSN position stand and Morton's 2018 meta-analysis.
- In trained lifters, stopping 1 or 2 reps short of failure builds as much muscle as going to failure.
- On a cut, heavy compound work keeps muscle in a deficit.
- Exercise swaps for injuries follow clinical guidelines.

## Development

```text
index.html                 generated, self-contained application
sw.js                      offline cache (forge-shell:<scope>:v33) and push handling
manifest.webmanifest       PWA installation metadata
src/
  engine.js                program generation and exercise library
  nutrition.js             calorie, macro and menu generation
  ui.js                    questionnaire, state, logging, interface, network requests
  style.css                Paper styles and themes
  index.template.html      page template
  build.sh                 assembles index.html
worker/
  src/index.js             Ask, /ping, /stats proxy
  src/stats.js             private statistics pages
  schema.sql               D1 tables and migration note
  wrangler.toml            model order, bindings, origins and rate limits
  rest-notify/             separate Web Push Worker, alarms, configuration and tests
screenshots/               demo screenshots
CHANGELOG.md               release history (RU / EN)
```

Build and preview locally (requires `bash` and `python3`, no frontend dependencies):

```bash
bash src/build.sh
python3 -m http.server 8000
# Open http://localhost:8000/
```

Edit files in `src/`, not the generated HTML. When changing app assets, rebuild and bump the cache version in `sw.js`. Commit the generated HTML with its sources. Production frontend: GitHub Pages from `main`. Deploy backend changes independently before publishing a frontend that needs them.

### Backend services

**Ask / statistics** (`worker/`):

```bash
cd worker
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

Configure the `ASK_URL` default in `src/ui.js` and the matching CSP connect-src in `src/build.sh`, allowed origins, model list and rate limits in `worker/wrangler.toml`. Models beginning with `@cf/` use the `AI` binding. The Gemini key and stats password must be Worker secrets, never committed. For a new D1 database:

```bash
npx wrangler d1 create forge-stats
# Put the returned database_id into wrangler.toml.
npx wrangler d1 execute forge-stats --remote --file schema.sql
npx wrangler secret put STATS_KEY
npx wrangler deploy
```

Use the migration comment in `worker/schema.sql` for older databases. Set `ASK_URL` to an empty string in the source to disable Ask and install statistics.

**Rest Web Push** (`worker/rest-notify/`): separate Worker `forge-rest`, SQLite Durable Objects, rate limits, VAPID signing. Set `REST_PUSH_URL` in `src/ui.js` and `ALLOWED_ORIGINS` in its configuration if self-hosting. Configure a stable private VAPID JWK as a Worker secret; do not regenerate it on normal deploys because existing subscriptions depend on it. Follow the [deployment and testing guide](worker/rest-notify/README.md).

```bash
cd worker/rest-notify
npm test
node sw.test.mjs
```

The frontend also has an equipment/limitations regression test (`node tests/kettlebell.test.cjs`), as well as `node tests/maintenance.test.cjs` for the maintenance goal. To run the optional mobile layout regression, install Python Playwright and its Chromium/WebKit browsers, then build and run `python3 tests/layout.py` from the repository root.

The tests cover VAPID signatures, endpoint restrictions, timer scheduling/extension/cancellation, stale revisions, redirect handling and the service worker notification handler. Real-device delivery is tested from the installed app.

## Disclaimer

FORGE helps you plan. It does not replace a doctor, a dietitian or a coach. If you have a condition or an injury, or take medication, check the program and the meal plan with a specialist.
