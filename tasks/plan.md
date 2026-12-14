# Implementation Plan: Reshit v1.0

Source spec: `brief/Reshit_Build_Brief.pdf` · Design: `Reshit Design System.zip`, `Reshit_Individual_Screens/`
Skill used: `agent-skills:planning-and-task-breakdown`

## In plain words

- We build Reshit in **27 small tasks**, in 6 phases. Each phase ends with you trying the app on your iPhone.
- **Riskiest parts first:** the phone database is proven before we build screens on it.
- By the end of **Phase 3**, the main thing works: type a task → name what's in the way → pick one small step → start → record what happened. All offline.
- Everything stays on the phone. No accounts, no server, no payments in v1.0.

## Where we are (updated 2026-12-08)

**Tasks 0 to 25 are done; Task 26's browser part is done.** The tick list is in [`todo.md`](todo.md). The code is on GitHub (private): `owususampson10/reshit`, branches `main` and `build/v1`.

| Phase | Status |
|---|---|
| 0 to 4 | Done |
| 5. Reflection, support, settings | Done (Checkpoint 5 waits for your iPhone review) |
| 6. Ready for testers | Task 26 started: VoiceOver and the release-build start time wait |

**Next:** Task 27's setup is done. Next: put the privacy policy online, then (with your OK) a `preview` APK build for your Android phone, then the first `production` upload to Play's internal track. Checkpoints 4 and 5 on your iPhone (VoiceOver included) are still open. The start time is measured on the first build.

## Context

This plan turns the brief's **P0 (must-have)** features into small steps that can each be checked: RS-F01–F07, F11 and F12.

## Decisions

| Decision | Why |
|---|---|
| One Expo app. `src/{app,domain,db,features,ui,device,strings}` | Your choice. Replaces the brief's 3-app monorepo |
| Expo Go for development | Your choice. Dev/store builds wait until launch |
| Layers: Screen → hook → use-case → repository → SQLite | From the brief. Screens never touch the database |
| `expo-sqlite` + Drizzle (database helper); Zustand only for small UI state | From the brief |
| Sync columns + `outbox` table from day one, no sync code | From the brief: lets us add cloud later without a rewrite |
| NativeWind classes read colours from CSS variables generated from `native/tokens.ts` | One source of truth for light + dark |
| All wording in `src/strings/en.ts` | From the brief: ready for translation |
| JS tabs with a custom tab bar | Native tabs can't match the design's pill |
| Clock is passed into use-cases | So tests can control dates |
| A DRAFT may close as blocked, deferred or rested | Approved 2026-12-01. The brief's rest, blocked and switch-duty paths need it |
| A repeated barrier means the last episode of the same duty | Default chosen by Claude, not confirmed by the user yet |
| Notes up to 1000 characters, category up to 60 | Chosen by Claude; the brief sets no limit |
| Top bar buttons are 48 high, not the README's 44 | The locked rules say 48 minimum, and rules win |
| Buttons scroll with the page instead of sticking to the bottom | At large text a fixed stack could cover the screen |
| The logo is the vector pack in `assets/brand` | Added by the user 2026-12-01. Used on the splash only |
| Pictures are the user's high-res ones (the cosy one is in no design, so it isn't used), as WebP in `assets/illustrations` | Added 2026-12-01. Scenes with no shape of their own get a light one, so dark hair shows in dark mode |
| The R logo is splash-only; screens use the green wordmark with three bars | User, 2026-12-01. Replaces "option A" |
| App opens in Light | User, 2026-12-01, as in the Settings picture |
| Text and control sizes come from the pictures, about 20% above the token numbers | User: screens must match the pictures |
| Purchases row is hidden | Task 26: v1.0 sells nothing, so a row that does nothing is hidden |
| Titles, headings and buttons grow only up to 48 px | Task 26: at 200% on a 360-wide phone, bigger words split in two. Body text still grows in full |
| Tab labels stop growing at 1.5x | Three long words side by side would break |
| `web.output` is `single`, used for browser testing only | A server build would try to open the phone database on the server |
| Two suggestions per barrier, as in `src/domain/barriers.ts` | Approved 2026-12-01. The brief often gives only one |
| Splash is our own screen, shown for at least 1.5 s | User: build `00_Splash`. Expo Go can't show a custom native splash |
| Theme and tab changes use a plain fade, no blur | User, 2026-12-02: the blur was too much. Instant with Reduce Motion |
| Theme control is the design's 70 × 42 stadium, with a 48-tall tap area | Measured from `12_Settings.png` |
| Barrier icons are redrawn as vectors | The design only had blurry 60–80 px crops with the tile colour baked in |
| Tapping a barrier tile is the choice; no Continue button | As in `04_Barrier.png`. Tiles and Skip move on to First action |
| "Missing something" always shows on two lines | User, 2026-12-02: it jumped to two lines when chosen |
| Drafts are kept on the phone, capped at 1000 characters, never synced | Task 13. Back keeps a draft, Cancel discards it |
| Choosing another task asks first, after the title is checked | Task 13 |
| What a blocked user needs is saved in the outcome's `note` | Chosen by Claude, not confirmed. The brief has no column for it; `next_action` stays free for Task 18 |
| Rest and Blocked screens have no picture; they follow `05_First_Action.png`'s layout with existing pictures | Chosen by Claude, not confirmed. The design set has no screen for these paths |
| Resting or saving as blocked goes back to Now, with no way Back into the closed attempt | So a closed attempt can't be reopened by mistake |
| Reminders: a time is needed; a time in quiet hours is refused, not moved; *Start now* cancels the reminder (the cue stays); reminders live in a local-only `reminder` table, never synced | Chosen by Claude in Task 20. The switch starts off though `06_Cue.png` shows it on (rule wins). Hidden below Guided since Task 23 |
| Resume is the Now tab's other look, shown when a step is active or started, a waiting cue's time has passed, or nothing was saved for 7 days. Its Continue does what Start now does | Chosen by Claude in Task 21. `09_Resume.png` shows the Now tab selected |
| A missed cue offers *Set a new time* or *Remove the time*, under "No backlog to clear." Removing keeps the cue's words | Chosen by Claude, not confirmed. No picture shows this note |
| A timed cue counts as missed only 60 minutes after its time, and never if its reminder was tapped | Chosen by Claude, not confirmed. The reminder goes off at the cue time, so opening the app then must not say "missed" |
| The return message (one, a week after the app was last opened, out of quiet hours) is off until opted in; its switch comes with Task 24 | Chosen by Claude, not confirmed. Stored in `support_pref.return_message` |
| Resume's title is 36 px and its Continue label 30 px (new `banner-title` and `button-large` tokens) | Measured from `09_Resume.png` |
| Reflection's "missing outcomes" is a 4th row, "N starts with no outcome yet", shown only when above 0 | Chosen by Claude, not confirmed. The brief asks for it; `10_Reflection.png` has 3 rows |
| "Starts without a reminder" counts every confirmed start not from a tapped reminder, cue starts included | Chosen by Claude. Matches the picture's wording |
| Support levels: Guided = barrier questions, cue, reminders; Light = cue only; Independent = no prompts. Reminders and the return message only at Guided | Chosen by Claude in Task 23, not confirmed |
| The offer of less help comes once per level, after 3 confirmed starts since the level was set. Saving the same level from it is "no thanks"; Back is no answer. The banner shows only when due | Chosen by Claude in Task 23. `10_Reflection.png` always shows the banner (rule wins) |
| First action shows the barrier's hint under the first field | The rule asks for a hint; the picture has none. Placed where it moves the layout least |
| Typing on First action and Blocked is kept as a draft tied to that attempt | Drafts never go to the outbox; a draft from an older attempt is ignored |
| *Make it smaller* shows a prompt and puts the cursor in the first field; it never clears the words | Chosen by Claude, not confirmed |
| An ACTIVE or STARTED attempt's *Start now* on Now opens Action mode; a READY one (cue saved) starts it and opens Action mode | Replaced the temporary reopen-First-action rule once Task 17 landed |
| Every task runs the fitting review skills and is tested in the browser | User's rule, in `AGENTS.md` |
| Theme and text size stay on this phone (never synced). Text size 80% to 200%, normal mid-slider, plus the phone's own size | Chosen by Claude in Task 24, not confirmed |
| Quiet hours default 22:00 to 07:00, save at once; set reminders keep their times. Test reminder after 5 s at any level | Chosen by Claude in Task 24, not confirmed |
| Settings adds Support level and Help rows that `12_Settings.png` doesn't have | Rules win; lower rows sit lower than the picture |
| Export: two buttons (JSON, CSV), one file each; CSV in plain words with formula-safe cells; outbox, reminder ids and drafts left out; files removed after sharing | Chosen by Claude in Task 25, not confirmed. The share sheet takes one file at a time |
| Delete asks on the page, wipes every table for every owner in one go, compacts the file, cancels every notification, clears display settings, returns to Welcome in Light; nothing queued for sync | Chosen by Claude in Task 25, not confirmed |
| Outbox keeps only the newest unsent copy of each record, with the oldest unsent base revision | Chosen by Claude in Task 25: old private text doesn't pile up |
| Android's cloud backup leaves Reshit out (`allowBackup: false`; some makers still allow phone-to-phone transfer on Android 12+); iPhone backups can include it. Privacy says both | Chosen by Claude in Task 25, not confirmed |
| Code lives in a private GitHub repo; `build/v1` is merged into `main` when the user asks | User, 2026-12-02 |

**For looks, pictures win (see AGENTS.md). For behaviour, rules win** (the design system says so): only *I've started* shows first, then *Finish for now* replaces it; reminders start off; the Reflection chart uses real data.

**Not in v1.0:** accounts, sync, payments, AI, analytics, programmes, probe mode, calendar. The *Purchases* row in the design is hidden (Task 26).

## What depends on what

```
Tooling → database proof → schema + repositories ┐
        → domain rules (no phone needed) ────────┼→ rescue flow → cues → return/reflection → settings → release
        → tokens, fonts → components ────────────┘
```

## Rules for every task

1. Read the Expo **v58** docs page first. Install with `npx expo install`.
2. Write the failing test first, then the code.
3. `npx tsc --noEmit`, lint and tests pass. Then one commit, only that task's files.
4. **Mac safety:** run heavy commands one at a time with `nice`; Jest with `--maxWorkers=1`; Expo with `--max-workers 1`. Stop the dev server during installs and lint.
5. Claude tests in the browser before handing over, and fixes what it finds: `npx expo start`, then `npm run web:test-proxy`, then http://localhost:8090. The user only looks at the result on the iPhone. Say what a browser can't prove (notifications, force-quit, safe area, keyboard, VoiceOver, native SQLite).
6. Before a task is ticked off: run every fitting skill from the table in `AGENTS.md`, and break the new code on purpose to prove the tests notice.
7. Each screen: light + dark, large text, screen reader labels, 48 pt touch targets, keyboard doesn't cover buttons, error keeps what was typed.
8. **Each screen matches its picture** in `Reshit_Individual_Screens/`: open it full size first, measure, then compare side by side before ticking off.

---

## Phase 0: Safe starting point

**0. Save the plan** ✅ Done (S). Copy this into `tasks/plan.md` and a tick-box list into `tasks/todo.md`.

**1. Clean baseline commit** ✅ Done (S). Branch `build/v1`.
- [x] NativeWind setup and starter cleanup committed; broken `reset-project` script removed from `package.json`
- [x] `brief/`, the zip and `Reshit_Individual_Screens/` added to `.gitignore` (they stay on your Mac, not in git)
- Check: `git status` is clean · Files: `.gitignore`, `package.json`, existing changes

**2. Lint** ✅ Done (S). Depends: 1. *This is what was running when the Mac froze, so it's alone.*
- [x] `eslint` + `eslint-config-expo` installed directly with `npx expo install`, not auto-installed by `expo lint`
- [x] `nice npx expo lint` passes
- Check: you've saved your work first; Mac stays responsive · Files: `eslint.config.js`, `package.json`

**3. Tests** ✅ Done (S). Depends: 2.
- [x] `jest-expo`, Jest 30, `@testing-library/react-native` 14+; NativeWind components render in a test
- [x] One tiny test passes with `--maxWorkers=1`
- Check: `npm test` · Files: `package.json`, `tsconfig.json`, one test

## Phase 1: Prove the risky parts

**4. Database on the iPhone** ✅ Done (M). Depends: 3.
- [x] `expo-sqlite`, Drizzle and its migrations work in Expo Go; a saved row is still there after a force-quit
- [x] `useLiveQuery` refreshes the screen (`enableChangeListener: true`)
- [x] NativeWind still works: `inline-import` is **merged** into `babel.config.js`; `sourceExts.push('sql')` goes **before** `withNativeWind`
- Check: on iPhone · Files: `babel.config.js`, `metro.config.js`, `drizzle.config.ts`, `src/db/client.ts`, temporary screen
- Watch: install SDK 58's `expo-sqlite`, not Drizzle docs' `@next`; pin a Drizzle version. Expo's exclusive transactions open a new connection without foreign keys, so use Drizzle's transaction with a **synchronous** callback and confirm rollback works.

**5. Full schema** ✅ Done (M). Depends: 4.
- [x] 6 brief tables + `outbox` + a local-only `draft` table (autosave needs one; action text can't be blank in `action_plan`)
- [x] The database itself enforces: one current duty; one open episode per duty; one outcome per episode
- [x] Support level defaults to Guided, reminders to off
- Check: migration runs on iPhone and in a Node test · Files: `src/db/schema.ts`, `sync.ts`, migrations, test
- Watch: first pick a Node SQLite driver that works on macOS 12 + Node 22 (`better-sqlite3` or built-in `node:sqlite`). Repositories receive the db as an argument so both work.

**6. State machine** ✅ Done (S). Depends: 3.
- [x] `DRAFT → READY → ACTIVE → STARTED → CLOSED`; every allowed move passes, every other move is rejected
- [x] *Finished* needs a confirmed start; a timer can never change state
- Files: `src/domain/episode.ts` + test

**7. Barrier and input rules** ✅ Done (S). Depends: 3.
- [x] 8 barriers + skip, with rule version; same barrier twice in a row gives a different, dismissable suggestion
- [x] Title 1–160 and action/signal 1–240 after trimming; no reminder in the past
- Files: `src/domain/barriers.ts`, `validation.ts` + tests

**8. Repositories and core use-cases** ✅ Done (M). Depends: 5, 6, 7.
- [x] Capture, plan, start, confirm, record outcome; each saves record + outbox row together or not at all
- [x] Doing the same start/outcome twice leaves one timestamp/record
- [x] Switching duty archives the old one and closes its open episode as *deferred*
- Files: `src/db/repositories.ts`, `src/domain/usecases.ts` + tests

> ✅ **Checkpoint 1 (passed):** tests pass; data survives a force-quit on your iPhone. You say go.

## Phase 2: Look and feel

**9. Tokens, fonts, theme** ✅ Done (M). Depends: 4.
- [x] Colours, type, spacing, radius from `native/tokens.ts`; no raw hex in screens
- [x] 5 Nunito fonts load before the first screen. Each weight is its own font family; never use `font-bold`
- [x] Light/Dark/System switching works (NativeWind's required `darkMode` setting confirmed first)
- Files: `src/ui/tokens.ts`, `tailwind.config.js`, `src/global.css`, `src/ui/theme.tsx`, `_layout.tsx`

**10. Basic pieces** ✅ Done (M). Depends: 9. Text, Button, TextField, Screen layout (safe area + keyboard), TopBar.
- [x] Match component READMEs; grow at 200% text without clipping; labels and disabled state announced
- Files: `src/ui/*` + tests

**11. Artwork** ✅ Done (M). Depends: 9. Icon (`react-native-svg`), Illustration, Wordmark, Banner, Blob.
- [x] Assets copied from the zip; art ignored by screen readers; shrinks before text does
- Files: `assets/`, `src/ui/*`

**12. App shell** ✅ Done (M). Depends: 10, 11. Three tabs + pushed flow screens.
- [x] Now · Reflection · Settings with pill tab bar; no tabs inside flows; Android back works
- [x] Welcome shows only until the guest profile is created; no permission prompt
- Files: `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `welcome.tsx`, `src/ui/TabBar.tsx`

> **Checkpoint 2:** Welcome and tabs on your iPhone, compared with the pictures in light and dark.

## Phase 3: The rescue flow (the heart of the app)

**13. Capture a duty: RS02 empty + RS03** ✅ Done (M). Depends: 8, 12.
- [x] Empty Now asks "What have you been putting off?"; saving shows the duty on Now
- [x] Draft returns after force-quit; *Choose another* confirms before archiving
- Files: `(tabs)/index.tsx`, `responsibility.tsx`, `src/features/duty/*`

**14. Barrier: RS04** ✅ Done (M). Depends: 13.
- [x] Pick one of 8 tiles or Skip; selected tile shows a tick; one column at very large text
- Files: `barrier.tsx`, `src/ui/BarrierTile.tsx`, `src/features/rescue/*`

**15. Rest and blocked paths** ✅ Done (S). Depends: 14.
- [x] Need rest → rest closes as *rested*; Missing something → "What do you need before you can begin?" saved, closes as *blocked*
- [x] Neither is worded as failure. *Shrink* and *Start now* from here moved to Task 16, since they need First action

**16. First action: RS05** ✅ Done (M). Depends: 14.
- [x] Two fields with autosave; barrier-matched hint; *Make it smaller* lets the user rewrite it
- [x] *Start now* → ACTIVE (69 ms in the browser, 23 ms on the iPhone)
- [x] From 15: Rest and Blocked screens offer *Do a smaller part* / *Start now anyway*, leading here

**17. Action mode: RS07** ✅ Done (M). Depends: 16.
- [x] Only *I've started* confirms; then *Finish for now* replaces it; *Change plan* returns to READY before a start
- [x] Timer optional, records nothing; force-quit reopens in the same state

**18. Outcome: RS08** ✅ Done (M). Depends: 17.
- [x] 5 equal choices; Finished without a start offers to confirm it in the same step
- [x] Double tap saves once; optional note and next action; Now shows the last action
- [x] *Start now* on Now skips the barrier (RS-F11)

> ✅ **Checkpoint 3 (passed 2026-12-03):** in **airplane mode** on your iPhone: capture → skip → start → finish → reopen shows one outcome. Setup takes under 60 seconds. Force-quit at every step.

## Phase 4: Cues and coming back

**19. Cue without reminder: RS06** ✅ Done (M). Depends: 16.
- [x] If/then text, optional date/time; works offline and with no permission; past times refused for reminders
- Files: `cue.tsx`, `src/ui/SelectField.tsx`, `src/features/cue/*`

**20. Reminders** ✅ Done (M). Depends: 19.
- [x] Off by default; permission asked only when switched on; if denied, cue still saves
- [x] Generic text ("You have something planned"); quiet hours respected; cancelled on close/switch/delete
- [x] Tap opens that duty, or Now if it's gone; Android channel created; no exact-alarm permission
- [x] Records whether a start came from a reminder, a cue, or neither
- Files: `src/device/notifications.ts`, `src/features/cue/*` + tests

**21. Resume and missed cues: RS09** ✅ Done (M). Depends: 18, 20.
- [x] Interrupted → "Continue where you left off."; after 7 days away → one next action, no backlog
- [x] Missed cue → offer new cue or remove; never more reminders
- [x] At most one opted-in return message after a quiet week
- Files: `src/domain/resume.ts`, `src/features/resume/*`

> **Checkpoint 4:** reminder allowed, denied and tapped on your iPhone; date moved forward 7 days.

## Phase 5: Reflection, support, settings

**22. Reflection: RS10** ✅ Done (M). Depends: 18.
- [x] Real 7-day counts by local day: starts, finishes, missing outcomes, starts without a reminder
- [x] Chart has labels and a text version; empty week handled kindly; no scores or praise
- Files: `src/domain/reflection.ts`, `src/features/reflection/*`

**23. Support level: RS11** ✅ Done (M). Depends: 20, 22.
- [x] Guided/Light/Independent change what's shown; each change records where it came from
- [x] After 3 confirmed starts: one offer. Declining keeps the level. Never automatic

**24. Settings display: RS12** ✅ Done (M). Depends: 9, 20.
- [x] Theme, text size (follows phone by default), notifications + test reminder, quiet hours; all survive restart
- [x] Help page with FAQ; Support level reachable from here

**25. Privacy, export, delete** ✅ Done (M). Depends: 8, 20.
- [x] Privacy page says what's stored; consent defaults off
- [x] Export readable JSON + CSV through the share sheet; temporary files removed
- [x] Delete confirms, cancels reminders, wipes all tables and drafts, returns to Welcome

> **Checkpoint 5:** every screen reviewed on your iPhone in light, dark and largest text.

## Phase 6: Ready for testers

**26. Quality pass** (M). Depends: all.
- [ ] Design `QA-CHECKLIST.md` done; VoiceOver through the whole flow; reduced motion; small screen
- [ ] Cold start under 3 s measured on a release build; upgrade from the first migration tested

**27. Brand and release setup** (M). Depends: 26.
- [ ] Splash and icon from `00_Splash.png`; starter blue `#208AEF` and Expo icon removed; dark splash
- [ ] App IDs and EAS profiles ready. **Building or submitting waits for your separate OK**

> **Checkpoint 6:** full acceptance list below passes.

---

## Final acceptance (from the brief, done by hand on iPhone)

Guest offline · double tap Start/Outcome · force-quit mid-action · rest path · notifications denied · 3 starts → one offer → decline → restore · return after 7 days · export then delete.

## Risks

| Risk | Level | What we do |
|---|---|---|
| Mac freezes again (cause unknown; screen system hung) | High | Rule 4; lint alone; commit after each task |
| NativeWind classes don't reach animated views | Low | Found 2026-12-02. Animated views use plain styles; a test guards it |
| The design's font may not be Nunito | Med | Nunito was chosen "by resemblance". The user can confirm the real font |
| Android not tested (only iPhone here) | High | Standard APIs throughout; test on a real Android phone before release |
| No automated full-app (Maestro) tests on macOS 12 | Med | The manual list above + strong domain tests |
| Barrier and outcome icons are drawn by Claude, not the designer | Low | Can be swapped for designer or AI exports |
| Dark colours were never approved screens | Low | You review at Checkpoint 2 |
| Pictures are taller than most phones | Low | Now and Reflection scroll a little |

## Needed from you later (blocks release only)

~~Who owns the code~~ (MIT under Sampson Owusu, 2026-12-14) · the real design font, if not Nunito · Apple Developer account ($99/year) and Google Play account · an Android phone · privacy policy, support email, launch countries · name and trademark check for "Reshit". The brief also recommends user interviews and a pilot; those are yours to run.

## How to run it

Reply **"go"** for one task at a time. Each task ends with tests, the browser check, the review skills and a commit; you only look at the result on the iPhone. Say **"push"** to upload to GitHub.
