This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Skills on every task (user's rule)

After each task is built, and before it is ticked off, invoke every agent skill that fits it and fix what they find. Don't skip this.

| Task touches | Skills to invoke |
|---|---|
| Every task | `agent-skills:code-review-and-quality`, `agent-skills:security-and-hardening` |
| Logic, rules, data or a bug fix | `agent-skills:test-driven-development` (before the code) |
| Screens or components | `agent-skills:frontend-ui-engineering`, `agent-skills:accessibility-engineering` |
| Use-cases or module boundaries | `agent-skills:api-and-interface-design` |
| Slow paths, lists, startup | `agent-skills:performance-optimization` |
| A bug or failing check | `agent-skills:debugging-and-error-recovery` |
| Release work | `agent-skills:shipping-and-launch` |

- Invoke the matching Expo skills too, on every task, exactly like the agent skills: call each one with the Skill tool for this task before ticking it off, and fix what it finds. Having read a skill in an earlier task doesn't count. They come from the official `expo@claude-plugins-official` plugin (enabled in `.claude/settings.json`). Start with `expo:expo-overview` when unsure. For Reshit:

| Task touches | Expo skills |
|---|---|
| Screens, routes, Back/Cancel, tabs | `expo-router`, `expo-native-ui` |
| Folders, where new code goes | `expo-project-structure` |
| Tokens, theme, shared components | `expo-design-system` |
| Motion, reduced motion, haptics | `expo-animation` |
| Offline data, SQLite, export | `expo-data-fetching` |
| Notifications, native modules, dev builds | `expo-dev-client` |
| SDK or package upgrades | `expo-upgrade` |
| Release: store builds, OTA updates, CI | `eas-app-stores`, `eas-update`, `eas-workflows` (paid EAS steps wait for the user's OK) |

  Not used here: `expo-app-clip`, `expo-brownfield`, `expo-dom`, `expo-web-to-native`, `expo-module`, `eas-hosting`.
- Design skills (user's choice 2026-12-14, installed globally): invoke these too, so the UI doesn't look AI-generated. They polish what the pictures leave open (spacing rhythm, empty/loading/error states, copy, contrast, motion feel). They never override a picture: if a skill's advice disagrees with a `Reshit_Individual_Screens/*.png`, the picture wins; tell the user.

| Task touches | Design skills |
|---|---|
| Screens or components | `impeccable`, `ui-ux-pro-max`, `no-ai-design-slop` |
| Motion, gestures, press feedback, haptics | `animate-expo` (alongside `expo-animation`) |

  Installed with them but not used here: `design`, `brand`, `design-system`, `ui-styling` (shadcn/web), `slides`, `banner-design`.
- End every task report with a `Skills:` line: which agent and Expo skills ran, what they found, what was fixed.
- Claude tests in the browser itself (see `tasks/plan.md`, rule 5). Never ask the user for screenshots; they cost the user tokens. Ask for a one-word reply only when a phone is the only way to know.

## Look and feel native on iOS and Android (user's rule)

Every screen must feel at home on both phones, while still looking like its picture.

1. Use each platform's own behaviour: the native stack and gestures, system switches and keyboards, a light haptic on key taps on iOS, the same gentle press-in on both (Expo's advice for a custom-designed app, user's choice 2026-12-03), and a plain ← arrow on Android in place of "‹ Back".
2. The pictures are iPhone screens. iOS follows them exactly; Android swaps in only its own conventions (such as the back arrow), never a different layout.
3. Prefer a native control when it can still match the picture. If a custom one is kept, say why.
4. Run `expo:expo-native-ui` on every screen task, and say what only an Android phone can prove.

## Screens must match the designs (user's rule)

`Reshit_Individual_Screens/*.png` is the truth for how every screen looks: layout, positions, colours, pictures, text sizes, icons. Don't invent layouts or swap pictures.

1. Before building a screen, open its picture at full size and measure positions, text widths and colours from it.
2. After building, render it at 404 px wide, put it next to the picture, and fix every difference before ticking the task off.
3. Where a picture and `tokens` numbers disagree, the picture wins. Where a picture and a behaviour rule disagree (for example reminders start off), the rule wins; tell the user.
4. Screen wordmark: green (`brand-deep`) with three bars at the T. The R logo is for the splash only.
5. The app opens in Light.

