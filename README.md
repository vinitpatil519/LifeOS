# LifeOS

## Hosted planner

Open the same production URL in Safari and on your PC. Sign in to Vercel with the project owner account. In **Me**, check that sync has completed. All devices share one private planner. Your colour theme, running timer and unsorted draft stay in the browser.

To move records from an older local copy, choose **Me → Profile & backups → Export backup** in that copy. Then use **Restore backup** once on the hosted site. This replaces the hosted record, so back it up first if needed.

Access is enforced by Vercel Authentication on **All Deployments**, including production. Keep this enabled and restrict project membership and sharing links. Anyone granted deployment access can use the shared planner. Never expose this API as a public site. Planner records are stored in a private Vercel Blob store outside the repository. Preview deployments use a separate record.

The Vercel build uses Node.js, installs the Blob SDK, runs the tests, checks private storage with a temporary object and then builds the cloud frontend. Conditional writes protect simultaneous edits. The local build and LAN server use only Node built-ins.

## Offline file

Open `LifeOS.html` on your PC for a standalone planner. The file stores data in your browser. Use **Me → Profile & backups** to change your name and timer, clear sample entries or export a JSON backup. Back up your planner before moving the file or clearing browser data.

## Share one planner on your PC and iPhone

Use Node.js 20 or later. The LAN server needs no npm install.

1. Run `npm run lan` in the project folder on your PC.
2. Open the full PC pairing link printed in the terminal.
3. Connect your iPhone to the same trusted Wi-Fi network. Scan the QR code with Camera or open the full phone link in Safari. QR codes appear if the PC has `qrencode`.
4. In Safari, select Share and Add to Home Screen for quick access. If a new browser opens with sample data, open the pairing link in that browser.

Keep the pairing links private. Anyone with a link and network access can read or edit the planner. The server uses plain HTTP. Use it only on trusted private networks. Keep the PC awake and the server running for syncing. Stop with Ctrl+C. No internet hosting is required.

The standalone file, LAN server and cloud site have separate storage. To transfer existing entries, export a backup from the file and restore it through Settings on the paired PC. A restore replaces the active planner. When devices disagree, export the current device first, then choose the copy to keep.

## Daily planning

- Select the palette icon by the clock to choose one of eight accents. Custom controls adjust the text, selected tab, border, dark background, glass tint, opacity, blur and corner radius. Each browser remembers its own look.
- **Today** shows a ring based on completed events, priorities and scheduled habits. Tap the date to choose a different day, or swipe across the date on a phone. Select Today to return to the current date.
- **Clear your head** accepts one thought per line. Select Sort it or press Ctrl/Command + Enter. A timed line makes an event and an untimed line makes a task. Use the microphone if your browser supports speech recognition. It may ask for permission and process speech through its provider. Keyboard dictation also works.
- **Week** accepts entries such as `Dentist Tue 4pm`, `gym every mon wed fri 7am`, `team call thu 11am for 45 min` and `walk every day 6pm`. Press Enter. The selected week determines weekday dates here. Today uses the next matching weekday. Select an empty hour to add an event manually. Editing or deleting a repeating event affects the series.
- **Reschedule** by dragging a block with your mouse or finger. Week snaps to 15-minute intervals and keeps the duration. On a phone, hold near the edge to scroll as you drag. In Month, drag to another date to keep the same time. Dragging a repeating event moves only that occurrence. Release outside the calendar or press Escape to cancel. Undo is available for six seconds after a move.
- Drag a **List** task onto a time in Week to reserve an hour. Tap the block to change its duration. Drag it back to List to clear the time. The task keeps its completion and priority, and appears once in the daily progress calculation.
- Tap the water glass to log a drink. Use the controls on Sleep, Move and Reading to adjust totals. Edit targets under Me. Select the count by Top 3 to change priorities. Select the plus by Streaks to record a quit date.
- Select **Me** for the monthly calendar, tasks, habits, goals for daily trackers, focus timer, search and settings. Choose the weekdays for each habit. Days off preserve its streak. Press N for a new task or Ctrl/Command + K for search.
- **Notes** keeps your daily reflections. Notes, mood, energy and completed focus minutes appear in your history. The active timer stays on the device where it started.
- Select **2027** to edit your word, rate eight areas, add goals and check off steps. The year grid brightens as you log activities. Select a square to revisit the day. The planning button copies a prompt for Claude. No planning data is sent automatically.

## Development

The editable frontend is in `public/`. Run `npm start` for loopback only, `npm test` for planner and API checks and `npm run build` to regenerate the standalone files. The server keeps records and pairing credentials in `.data/`. Exclude this folder when sharing source code.

For the optional mouse and touch regression tests on Linux, run `npm install --no-save --ignore-scripts --package-lock=false playwright-core@1.60.0 @sparticuz/chromium@148.0.0` and `node tests/calendar.browser.mjs`. These checks use a local calendar fixture in an isolated browser.

Adwaita Sans and Anton are distributed under the SIL Open Font License in `public/font-license.txt`.
