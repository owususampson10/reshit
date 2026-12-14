# Reshit

**Start the work that matters.**

![Reshit: start the work that matters](store/feature-graphic.jpg)

<p align="center">
  <img src="store/screens/01-now.jpg" width="250" alt="Now: one task that matters, right now">
  <img src="store/screens/02-barrier.jpg" width="250" alt="Say what is in the way">
  <img src="store/screens/03-first_action.jpg" width="250" alt="Pick one small first step">
</p>
<p align="center">
  <img src="store/screens/04-cue.jpg" width="250" alt="Plan a cue">
  <img src="store/screens/05-reflection.jpg" width="250" alt="Reflection on the last 7 days">
  <img src="store/screens/06-support_level.jpg" width="250" alt="Choose your support level">
</p>

Reshit is a gentle rescue for the moment you are avoiding a task. You name the one thing you have been putting off, say what is in the way, choose one small first step, and start. Then you record honestly what happened.

There are no streaks, scores or guilt. Everything stays on your phone: no account, no server, and no internet needed.

> **Status:** in development (v1.0). The plan and progress are in [`tasks/plan.md`](tasks/plan.md) and [`tasks/todo.md`](tasks/todo.md).

## What works so far

- Splash, Welcome, and a guest start with no sign-up
- The Now, Reflection and Settings tabs, matching the screen designs
- Adding a task, which then shows on Now
- **The rescue flow:** say what's in the way (or skip), take a rest, or name what you're missing; pick one small first step; then start
- **Action mode:** only *I've started* counts as a start, then *Finish for now*; an optional focus timer that records nothing
- **Outcome:** five equal choices, an optional note and next action. Now then shows your last action, and *Start now* goes straight back in
- **Cues:** an if/then plan ("After breakfast, I will open the report.") with an optional date and time
- **Reminders:** off until you switch one on, and only then does the phone ask for permission. If you say no, your cue still works. The lock screen only ever says "You have something planned."
- **Coming back:** after an interruption, a missed cue or a week away, Now shows one next action and "No backlog to clear." A missed cue offers a new time or none; nothing is ever re-sent on its own. One gentle return message after a quiet week, only if you switch it on in Settings > Notifications.
- **Reflection:** real counts for the last 7 days (confirmed starts, finished steps, starts without a reminder), with a chart you can also hear as text. An empty week is fine; no scores or praise.
- **Support level:** Guided, Light or Independent, changed only by you. After 3 starts the app may offer less help, once; saying no keeps your level.
- **Settings:** Light, Dark or System; your own text size or the phone's; quiet hours; a test reminder; and a short Help page. All kept after a restart.
- Works offline and survives a force-quit at every step (checked on an iPhone)
- Feels native on iPhone and Android: the phone's own switches and pickers, haptics, a gentle press-in, and Android's back arrow
- Light, Dark and System themes, with a gentle fade between screens
- A local database with rules that keep data safe: all-or-nothing saves, one current task, and one outcome per attempt

- **Privacy, export and delete:** a Privacy page that says what is kept and where; Export data shares a readable JSON or a spreadsheet-ready CSV; Delete all data asks twice, then removes everything, cancels every reminder and starts fresh

Still to come: the quality pass and release setup.

## Built with

| Part | Tool |
| --- | --- |
| App | [Expo](https://expo.dev) SDK 58, React Native, [Expo Router](https://docs.expo.dev/router/introduction/) |
| Styling | [NativeWind](https://www.nativewind.dev), with colours and sizes from the Reshit design system |
| Data | [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) and [Drizzle ORM](https://orm.drizzle.team), stored on the phone only |
| Tests | Jest, `jest-expo` and React Native Testing Library |

## Run it

You need Node 22 and the [Expo Go](https://expo.dev/go) app on your phone.

```bash
npm install
npx expo start
```

Scan the QR code with your phone's camera (iPhone) or with Expo Go (Android). Your phone and computer must be on the same Wi-Fi.

In Expo Go, reminders show as coming from Expo Go, and on Android they can arrive a few minutes late (Reshit doesn't ask for exact-time alarms).

## Check it

```bash
npm test          # all tests
npx tsc --noEmit  # type check
npx expo lint     # lint
```

### Test in a browser

Reminders and the date and time pickers only work on a phone; the browser shows a note instead.

The phone database needs two security headers on the web, which Expo's dev page can't send. A small local helper adds them:

```bash
npx expo start            # first terminal
npm run web:test-proxy    # second terminal
```

Then open <http://localhost:8090>.

## How the code is laid out

```
src/
  app/        Screens. Every file is a route (Expo Router).
  domain/     The rules: rescue steps, barriers, text limits, use-cases.
  db/         Database tables, migrations and repositories.
  features/   Hooks and logic for one screen or flow.
  device/     The one place that talks to the phone's notifications.
  ui/         Shared pieces: text, buttons, fields, artwork, theme.
  strings/    All wording, ready for translation.
assets/       Logo, pictures and fonts.
tasks/        The build plan and checklist.
__mocks__/    A pretend phone for tests (scheduled reminders, permission, taps).
```

Screens never talk to the database directly. They call a use-case in `src/domain`, which saves through `src/db`. Each save also adds a row to an `outbox` table, so cloud sync can be added later without a rewrite. Reminders are the exception: they belong to one phone, so they live in a local-only `reminder` table and are never synced.

## How we work

The rules for anyone (person or AI) changing this project are in [`AGENTS.md`](AGENTS.md). In short:

- **Screens must look exactly like their designs.** Behaviour rules, such as reminders starting off, still win.
- **Tests come first**, and every task is checked with code-review, security and accessibility reviews.
- **The app opens in Light** and respects Reduce Motion.

## Privacy

Your tasks, notes and outcomes are stored only on your phone. Reshit sends nothing anywhere, and nothing needs an account. You can export a copy or delete everything from Settings. Android's cloud backup leaves Reshit's data out (some phones may still copy it to a new phone); an iPhone's own backup can include it.

## Licence

MIT, © 2026 Sampson Owusu. See [`LICENSE`](LICENSE).
