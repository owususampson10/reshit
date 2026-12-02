# Reshit

**Start the work that matters.**

Reshit is a gentle rescue for the moment you are avoiding a task. You name the one thing you have been putting off, say what is in the way, choose one small first step, and start. Then you record honestly what happened.

There are no streaks, scores or guilt. Everything stays on your phone: no account, no server, and no internet needed.

> **Status:** in development (v1.0). The plan and progress are in [`tasks/plan.md`](tasks/plan.md) and [`tasks/todo.md`](tasks/todo.md).

## What works so far

- Splash, Welcome, and a guest start with no sign-up
- The Now, Reflection and Settings tabs, matching the screen designs
- Adding a task, which then shows on Now
- Light, Dark and System themes, with a gentle fade between screens
- A local database with rules that keep data safe: all-or-nothing saves, one current task, and one outcome per attempt

Still to come: the rescue flow (barrier, first action, start, outcome), cues and reminders, the real 7-day reflection, support levels, and the rest of Settings.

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

## Check it

```bash
npm test          # all tests
npx tsc --noEmit  # type check
npx expo lint     # lint
```

### Test in a browser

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
  ui/         Shared pieces: text, buttons, fields, artwork, theme.
  strings/    All wording, ready for translation.
assets/       Logo, pictures and fonts.
tasks/        The build plan and checklist.
```

Screens never talk to the database directly. They call a use-case in `src/domain`, which saves through `src/db`. Each save also adds a row to an `outbox` table, so cloud sync can be added later without a rewrite.

## How we work

The rules for anyone (person or AI) changing this project are in [`AGENTS.md`](AGENTS.md). In short:

- **Screens must look exactly like their designs.** Behaviour rules, such as reminders starting off, still win.
- **Tests come first**, and every task is checked with code-review, security and accessibility reviews.
- **The app opens in Light** and respects Reduce Motion.

## Privacy

Your tasks, notes and outcomes are stored only on your phone. Reshit sends nothing anywhere, and nothing needs an account.
