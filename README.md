# LifeOS

A personal planner with a React dashboard, time blocking, habits, daily check-ins, a focus timer and yearly goals. New planners start empty. Existing LifeOS backups and the browser key `lifeos.v1` still work.

## Start on your PC

Use Node.js 22.13+ or 24+ and run these commands from the repository root.

```sh
npm ci
npm start
```

Open the complete private PC link printed by the server. **Today** shows daily totals and **Insights** shows monthly focus time and the last seven days of scheduled blocks. The chart counts each scheduled block at its full duration, including overlaps. Use the avatar for **Me**. The dock moves to the bottom on phones.

**Storage matters.** The hosted planner, paired PC server and standalone file are separate. To keep existing entries, reopen the same URL or file in the same browser profile. To transfer data, export from the original planner under **Me → Profile & backups**, then restore the JSON backup in the destination. Download a copy of the destination first.

## Connect Apple Calendar

1. On iPhone, open Calendar → Calendars → Add Calendar. Create one private iCloud calendar named **LifeOS**. Check that it is visible on the phone.
2. With two-factor authentication enabled, visit [Apple Account](https://account.apple.com/) → Sign-In and Security → App-Specific Passwords and generate one for LifeOS. [Apple's setup and revocation guide](https://support.apple.com/en-us/102654) explains how this works.
3. On the paired PC at `127.0.0.1`, or on the configured private production site, open **Me → Apple Calendar**. Enter your Apple Account email and the new app-specific password in that form only. Never enter the main Apple password or share codes in chat.
4. Select **Connect and sync**. Add a task and check **Block time on calendar**, or drag a task from List to a slot in Week. Check the entry on your phone. Move it and verify the same entry moves. **Sync now** retries manually.

The app publishes scheduled tasks and events, including recurring events and exceptions, using CalDAV. Times follow the local wall clock. Untimed tasks, untouched samples, journal text and health logs stay out. Marking a task complete leaves the time block in place. Removing its time or deleting it removes the corresponding event. Make calendar changes in LifeOS. Changes made in Apple Calendar do not flow back.

Calendar sync runs from the paired or hosted app after the planner saves and when you reopen it. Keep the server running and the app open until the calendar status updates. Planner saves continue if iCloud is unavailable. **Disconnect** removes stored credentials and leaves existing iCloud events intact. Revoke the password at Apple to withdraw access. A standalone HTML file has no calendar server.

Credentials are encrypted separately from backups. On a PC the key and encrypted record are both in `.data/`. Protect this directory and exclude it from sharing. For hosted use, keep Vercel Authentication enabled on all deployments, and add a production-only sensitive environment variable named `LIFEOS_CALENDAR_KEY` before deploying. Generate it privately with `openssl rand -hex 32`. Keep the key stable. The encrypted connection lives in private Blob storage. Preview deployments disable iCloud access. Anyone with access to this single-owner app can edit the shared planner and its schedule.

## Steps and Claude usage

Both cards sit on **Today** in the hosted planner. Other devices push readings to `/api/signals`, which stays behind Vercel Authentication. Create a secret under Vercel → project → Settings → Deployment Protection → **Protection Bypass for Automation**. The secret opens the whole planner. Keep it out of chats and commits, and revoke it there if a device is lost.

**Steps.** Apple Health has no web API. An iPhone Shortcut sends the daily totals. Select **Set up Apple Health** on the card for the steps. The request body is:

```json
{ "health": { "date": "2026-12-27", "steps": 6230, "kcal": 312, "km": 4.57 } }
```

Send the headers `X-LifeOS-Client: 1` and `x-vercel-protection-bypass: <secret>`. The last 60 days are kept in private Blob storage, separate from planner backups. Set the goal under **Daily goals**.

**Claude usage.** Claude Code passes its 5-hour and weekly limits to the [status line](https://code.claude.com/docs/en/statusline) on Pro and Max plans. `tools/claude-usage.mjs` forwards them when they change. No Claude credential is read or stored. Usage from other Claude apps appears after the next Claude Code reply.

1. Save `{"url":"https://your-lifeos-address","bypass":"<secret>"}` as `.data/signals.json` and run `chmod 600 .data/signals.json`.
2. In the `statusLine` command in `~/.claude/settings.json`, after the input is read with `input=$(cat)`, add `printf '%s' "$input" | setsid -f node /path/to/tools/claude-usage.mjs >/dev/null 2>&1;`.

## Hosted planner

Open the same production URL in Safari and on your PC. Add it to the iPhone Home Screen and sign in to Vercel in the installed app if prompted. In **Me**, check that sync has completed. All devices share one private planner. Your colour theme, running timer and unsorted draft stay in the browser.

While visible, the hosted app checks for saved changes every two seconds. It checks private storage directly on launch, on return from the background and every three minutes in case a notification was missed. A phone that has suspended the app catches up when you reopen it. Finish an open editor before expecting the view to refresh. If a save fails, the app keeps the pending edit in browser storage and retries. If two copies conflict, export a backup before choosing which copy to keep.

To move records from an older local copy, choose **Me → Profile & backups → Export backup** in that copy. Then use **Restore backup** once on the hosted site. This replaces the hosted record, so back it up first if needed.

Access is enforced by Vercel Authentication on **All Deployments**, including production. Keep this enabled and restrict project membership and sharing links. Anyone granted deployment access can use the shared planner. Never expose this API as a public site. Planner records are stored in a private Vercel Blob store outside the repository. Preview deployments use a separate record.

The Vercel build uses Node.js, installs the Blob SDK, runs the tests, checks private storage with a temporary object and then builds the cloud frontend. Conditional writes protect simultaneous edits. Use the same Node dependencies for desktop and hosted builds.

## Offline file

Open `LifeOS.html` on your PC for a standalone planner. The file stores data in your browser. Use **Me → Profile & backups** to change your name and timer, clear sample entries or export a JSON backup. Back up your planner before moving the file or clearing browser data.

## Share one planner on your PC and iPhone

Run `npm ci` once before starting the LAN server.

1. Run `npm run lan` in the project folder on your PC.
2. Open the full PC pairing link printed in the terminal.
3. Connect your iPhone to the same trusted Wi-Fi network. Scan the QR code with Camera or open the full phone link in Safari. QR codes appear if the PC has `qrencode`.
4. In Safari, select Share and Add to Home Screen for quick access. Open the pairing link in each new browser profile.

Keep the pairing links private. Anyone with a link and network access can read or edit the planner. The server uses plain HTTP. Use it only on trusted private networks. Keep the PC awake and the server running for syncing. Stop with Ctrl+C. No internet hosting is required.

The standalone file, LAN server and cloud site have separate storage. To transfer existing entries, export a backup from the file and restore it through Settings on the paired PC. A restore replaces the active planner. When devices disagree, export the current device first, then choose the copy to keep.

## Daily planning

- Use the palette icon in the dock or **Me → Appearance** for four palettes, light and dark mode and eight accent colours. Custom controls adjust the text, selected tab, border, dark background, glass tint, opacity, blur and corner radius. Each browser remembers its own look.
- **Today** shows a progress gauge based on completed events, priorities and scheduled habits. Tap the date to choose a different day, or swipe across the date on a phone. Select Today to return to the current date.
- **Clear your head** accepts one thought per line. Select Sort it or press Ctrl/Command + Enter. A timed line makes an event and an untimed line makes a task. Use the microphone if your browser supports speech recognition. It may ask for permission and process speech through its provider. Keyboard dictation also works.
- **Week** accepts entries such as `Dentist Tue 4pm`, `gym every mon wed fri 7am`, `team call thu 11am for 45 min` and `walk every day 6pm`. Press Enter. The selected week determines weekday dates here. Today uses the next matching weekday. Select an empty hour to add an event manually. Editing or deleting a repeating event affects the series.
- **Reschedule** by dragging a block with your mouse or finger. Week snaps to 15-minute intervals and keeps the duration. On a phone, hold near the edge to scroll as you drag. In Month, drag to another date to keep the same time. Dragging a repeating event moves only that occurrence. Release outside the calendar or press Escape to cancel. Undo is available for six seconds after a move.
- Drag a **List** task onto a time in Week to reserve an hour. Tap the block to change its duration. Drag it back to List to clear the time. The task keeps its completion and priority, and appears once in the daily progress calculation.
- Tap the water glass to log a drink. Use the controls on Sleep, Move and Reading to adjust totals. Edit targets under Me. Select the list icon by Top 3 to change priorities. Select the plus by Streaks to record a quit date.
- Select **Me** for the monthly calendar, tasks, habits, goals for daily trackers, focus timer, search and settings. Choose the weekdays for each habit. Days off preserve its streak. Press N for a new task or Ctrl/Command + K for search.
- **Notes** keeps your daily reflections. Notes, mood, energy and completed focus minutes appear in your history. The active timer stays on the device where it started.
- Start a **Focus timer** to see the remaining time at the front of the browser tab title. Pausing holds the countdown. If the session ends in the background, the tab shows **00:00 · Done** until you return. A suspended tab catches up when the browser wakes it.
- Select the year in the top bar or **Me → Year plan** to edit your word, rate eight areas, add goals and check off steps. The year grid brightens as you log activities. Select a square to revisit the day. The planning button copies a prompt for Claude. No planning data is sent automatically.

## Development

The app originally used plain JavaScript under `public/` with a single `public/style.css` file. React now renders the Corbel dashboard and navigation. Calendar gestures, editors, planner storage and backups keep their existing data model. The [Corbel sample by Code and Chill](https://codeandchill.store/templates/corbel) is adapted to LifeOS data and actions.

- `components/ui/corbel-sales-dashboard.tsx` and `components/ui/insights.tsx` contain the dashboard and charts. `demo.tsx` mounts the real planner. The alias `@/components/ui` maps to the repository's `components/ui` directory so the shadcn CLI and imports agree on where reusable components live.
- `styles/globals.css` is the Tailwind v4 entry and contains palette tokens and the responsive shell. `public/style.css` styles the classic views. `lib/utils.ts` exports `cn`. `components.json` and `tsconfig.json` define the shadcn paths.
- `npm run ui` builds React and Tailwind into ignored files under `public/`. Run it after editing TSX or the Tailwind entry. Starting the server and building either distribution run it automatically.
- `npm run typecheck`, `npm test` and `npm run test:browser` check TypeScript, data handling, CalDAV reconciliation with a simulated provider, mouse and touch gestures, persistence and responsive layouts. Browser checks use a bundled Linux Chromium and disposable data.
- `npm run build` creates `dist/index.html` plus `../LifeOS.html` and `../index.html` for offline use. `node build.mjs --cloud` creates the Vercel frontend. The Vercel build checks private Blob storage with a disposable record.

### React and shadcn setup

For this checkout, `npm ci` installs everything. To reproduce the setup on a plain React project, install the runtime and build dependencies, configure the `@/*` alias in TypeScript, and initialize shadcn once.

```sh
npm install react react-dom motion lucide-react clsx tailwind-merge @fontsource-variable/urbanist
npm install -D typescript @types/react @types/react-dom @types/node esbuild tailwindcss @tailwindcss/cli
npx shadcn@latest init
```

Use the [manual shadcn configuration](https://ui.shadcn.com/docs/installation/manual) for a custom build such as LifeOS. This repository already provides the config and [Tailwind CLI](https://tailwindcss.com/docs/installation/tailwind-cli) entry. To add a component, run, for example, `npx shadcn@latest add button` in the repository root. Check any proposed changes to the shared styles.

Urbanist, Adwaita Sans and Anton are distributed under the SIL Open Font License. The build includes their licenses in the offline HTML.
