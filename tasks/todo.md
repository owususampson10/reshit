# Reshit v1.0 tasks

Details, rules and risks: `tasks/plan.md`

## Phase 0: Safe starting point

- [x] **Task 0: Save the plan** (S). Copy this into `tasks/plan.md` and a tick-box list into `tasks/todo.md`.

- [x] **Task 1: Clean baseline commit** (S). Branch `build/v1`.
  - [x] NativeWind setup and starter cleanup committed; broken `reset-project` script removed from `package.json`
  - [x] `brief/`, the zip and `Reshit_Individual_Screens/` added to `.gitignore` (they stay on your Mac, not in git)
  - Check: `git status` is clean · Files: `.gitignore`, `package.json`, existing changes

- [x] **Task 2: Lint** (S). Depends: 1. *This is what was running when the Mac froze, so it's alone.*
  - [x] `eslint` + `eslint-config-expo` installed directly with `npx expo install`, not auto-installed by `expo lint`
  - [x] `nice npx expo lint` passes
  - Check: you've saved your work first; Mac stays responsive · Files: `eslint.config.js`, `package.json`

- [x] **Task 3: Tests** (S). Depends: 2.
  - [x] `jest-expo`, Jest 30, `@testing-library/react-native` 14+; NativeWind components render in a test
  - [x] One tiny test passes with `--maxWorkers=1`
  - Check: `npm test` · Files: `package.json`, `tsconfig.json`, one test

## Phase 1: Prove the risky parts

- [x] **Task 4: Database on the iPhone** (M). Depends: 3.
  - [x] `expo-sqlite`, Drizzle and its migrations work in Expo Go; a saved row is still there after a force-quit
  - [x] `useLiveQuery` refreshes the screen (`enableChangeListener: true`)
  - [x] NativeWind still works: `inline-import` is **merged** into `babel.config.js`; `sourceExts.push('sql')` goes **before** `withNativeWind`
  - Check: on iPhone · Files: `babel.config.js`, `metro.config.js`, `drizzle.config.ts`, `src/db/client.ts`, temporary screen
  - Watch: install SDK 58's `expo-sqlite`, not Drizzle docs' `@next`; pin a Drizzle version. Expo's exclusive transactions open a new connection without foreign keys, so use Drizzle's transaction with a **synchronous** callback and confirm rollback works.

- [x] **Task 5: Full schema** (M). Depends: 4.
  - [x] 6 brief tables + `outbox` + a local-only `draft` table (autosave needs one; action text can't be blank in `action_plan`)
  - [x] The database itself enforces: one current duty; one open episode per duty; one outcome per episode
  - [x] Support level defaults to Guided, reminders to off
  - [x] `rescue_episode` also stores the suggestion shown (not in the brief; `suggestFor` needs it to spot repeats)
  - Check: migration runs on iPhone and in a Node test · Files: `src/db/schema.ts`, `sync.ts`, migrations, test
  - Watch: first pick a Node SQLite driver that works on macOS 12 + Node 22 (`better-sqlite3` or built-in `node:sqlite`). Repositories receive the db as an argument so both work.

- [x] **Task 6: State machine** (S). Depends: 3.
  - [x] `DRAFT → READY → ACTIVE → STARTED → CLOSED`; every allowed move passes, every other move is rejected
  - [x] *Finished* needs a confirmed start; a timer can never change state
  - Files: `src/domain/episode.ts` + test

- [x] **Task 7: Barrier and input rules** (S). Depends: 3.
  - [x] 8 barriers + skip, with rule version; same barrier twice in a row gives a different, dismissable suggestion
  - [x] Title 1–160 and action/signal 1–240 after trimming; no reminder in the past
  - Files: `src/domain/barriers.ts`, `validation.ts` + tests

- [x] **Task 8: Repositories and core use-cases** (M). Depends: 5, 6, 7.
  - [x] Capture, plan, start, confirm, record outcome; each saves record + outbox row together or not at all
  - [x] Doing the same start/outcome twice leaves one timestamp/record
  - [x] Switching duty archives the old one and closes its open episode as *deferred*
  - [x] A repeated barrier means the last episode of the same duty
  - Files: `src/db/repositories.ts`, `src/domain/usecases.ts` + tests

- [x] **Checkpoint 1:** tests pass; data survives a force-quit on your iPhone. You say go.

## Phase 2: Look and feel

- [x] **Task 9: Tokens, fonts, theme** (M). Depends: 4.
  - [x] Colours, type, spacing, radius from `native/tokens.ts`; no raw hex in screens
  - [x] 5 Nunito fonts load before the first screen. Each weight is its own font family; never use `font-bold`
  - [x] Splash stays up until fonts and the database are ready (`DbProvider` shows nothing while it loads)
  - [x] Light/Dark/System switching works (NativeWind's required `darkMode` setting confirmed first)
  - Files: `src/ui/tokens.ts`, `tailwind.config.js`, `src/global.css`, `src/ui/theme.tsx`, `_layout.tsx`

- [x] **Task 10: Basic pieces** (M). Depends: 9. Text, Button, TextField, Screen layout (safe area + keyboard), TopBar.
  - [x] Match component READMEs; grow at 200% text without clipping; labels and disabled state announced
  - Files: `src/ui/*` + tests

- [x] **Task 11: Artwork** (M). Depends: 9. Icon (`react-native-svg`), Illustration, Wordmark, Banner, Blob.
  - [x] Drawn Back chevron and error mark swapped for the icon set; link buttons get their trailing chevron
  - [x] Assets copied from the zip; art ignored by screen readers; shrinks before text does
  - Files: `assets/`, `src/ui/*`

- [x] **Task 12: App shell** (M). Depends: 10, 11. Three tabs + pushed flow screens.
  - [x] Now · Reflection · Settings with pill tab bar; no tabs inside flows; Android back works
  - [x] Welcome shows only until the guest profile is created; no permission prompt
  - Files: `src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `welcome.tsx`, `src/ui/TabBar.tsx`

- [ ] **Checkpoint 2:** Welcome and tabs on your iPhone, compared with the pictures in light and dark.

## Phase 3: The rescue flow (the heart of the app)

- [x] **Task 13: Capture a duty: RS02 empty + RS03** (M). Depends: 8, 12.
  - [x] Screens match pictures 02 and 03; saving a task shows it on Now
  - [x] Empty Now asks "What have you been putting off?"; saving shows the duty on Now
  - [x] Draft returns after force-quit; *Choose another* confirms before archiving
  - [x] Drafts have a size limit, so a huge paste can't fill the phone
  - Files: `(tabs)/index.tsx`, `responsibility.tsx`, `src/features/duty/*`

- [x] **Task 14: Barrier: RS04** (M). Depends: 13.
  - [x] Pick one of 8 tiles or Skip; selected tile shows a tick; one column at very large text
  - [x] Matches `04_Barrier.png`; icons redrawn as vectors from the design
  - [x] Choosing moves on to First action (Task 16)
  - Files: `barrier.tsx`, `src/ui/BarrierTile.tsx`, `src/features/rescue/*`

- [x] **Task 15: Rest and blocked paths** (S). Depends: 14.
  - [x] Need rest → *Rest for now* closes as rested; Missing something → "What do you need before you can begin?" saved, closes as blocked
  - [x] Neither is worded as failure (a test checks the wording); a repeated barrier shows the other idea, with *Show the usual idea*
  - Moved to Task 16: *shrink to the essential* and *Start now* from these screens. Both need First action, which doesn't exist yet
  - Files: `rest.tsx`, `blocked.tsx`, `src/features/rescue/*`, `markBlocked` + `suggestionShown` in `usecases.ts`

- [x] **Task 16: First action: RS05** (M). Depends: 14.
  - [x] Two fields with autosave; barrier-matched hint; *Make it smaller* lets the user rewrite it
  - [x] *Start now* → ACTIVE, saved with its step in one go (69 ms in the browser)
  - [x] Saving takes under 300 ms on the iPhone (measured 23 ms in Expo Go, 2026-12-03)
  - [x] From Task 15: what's typed in "What you need" (Blocked screen) survives a force-quit, like other drafts. It is kept after *Start now anyway* too, until the attempt ends (user OK, 2026-12-03)
  - [x] From Task 15: the Rest and Blocked screens get *Do a smaller part* / *Start now anyway*, leading here. Direct start stays possible
  - *Choose a cue* opens Cue (Task 19). Now's *Start now* on an active or started attempt opens Action mode (Task 17)
  - Files: `first-action.tsx`, `src/features/rescue/*`, `startPlan` + `planFor` in `usecases.ts`, plan/need drafts in `drafts.ts`

- [x] **Task 17: Action mode: RS07** (M). Depends: 16.
  - [x] Only *I've started* confirms; then *Finish for now* replaces it; *Change plan* returns to READY before a start
  - [x] Timer optional, records nothing; force-quit reopens in the same state
  - Start now on First action opens Action mode, with Now behind it (Back goes to Now from every path)
  - *Finish for now* opens Outcome (Task 18). Timer starts off; it keeps counting if you leave and come back while the app is open (fixed 2026-12-03)
  - Files: `action.tsx`, `src/features/rescue/FocusTimer.tsx`, `timer.ts`, `startRoute.ts`, "focus" art

- [x] **Task 17b: Native feel on both phones** (S). Depends: 17.
  - [x] iOS: a light haptic on key taps (Start now, I've started, Save, choosing a barrier or a setting); none on Android or web
  - [x] Both phones: a gentle press-in (scale 0.97, about 120 ms) on buttons, bar buttons, tiles, tabs and choices; none with reduce motion. Chosen over an Android ripple, 2026-12-03
  - [x] Android: the top bar shows a plain ← arrow, still read out as "Back"; iOS keeps "‹ Back" as in the pictures
  - Files: `src/ui/feedback.ts`, `src/ui/PressIn.tsx`, `Button.tsx`, `TopBar.tsx`, `BarrierTile.tsx`, `SegmentedControl.tsx`, `SelectField.tsx`, `arrow-back` icon
  - Left as they are: tab switches and list rows don't sink (Expo's advice: tabs never animate, full-width rows highlight). Category rows keep their highlight
  - [x] iOS smooth corners (`borderCurve: "continuous"`) on every rounded corner, through `src/ui/corners.ts`; pills stay as they are. A test fails if a new rounded corner forgets it

- [x] **Task 18: Outcome: RS08** (M). Depends: 17.
  - [x] 5 equal choices; Finished without a start offers to confirm it in the same step ("Yes, I did start" box, never ticked for you)
  - [x] Double tap saves once; optional note and next action; Now shows the last action
  - [x] *Start now* on Now skips the barrier (RS-F11)
  - Choices made (Claude): note and next action show under the choices once one is picked (the picture has none; the brief asks for them). Start now: an unfinished step starts again straight in Action mode; a new next action opens First action filled in; a finished step with no next action asks the barrier questions again
  - The timer clears when the outcome is saved; Back from Outcome finds it still running
  - Files: `outcome.tsx`, `OutcomeChoice.tsx`, `StartConfirm.tsx`, `startRoute.ts` (`startFromNow`), `lastAction` / `startDirect` in `usecases.ts`, "outcome" art

- [x] **Checkpoint 3 (biggest one):** in **airplane mode** on your iPhone: capture → skip → start → finish → reopen shows one outcome. Setup takes under 60 seconds. Force-quit at every step.
  - Passed on iPhone 2026-12-03, in two rounds: airplane mode with the app open, then force-quit at every step online (Expo Go reloads from the Mac, so it can't reopen offline; a store build can)

## Phase 4: Cues and coming back

- [x] **Task 19: Cue without reminder: RS06** (M). Depends: 16.
  - [x] If/then text, optional date/time; works offline and with no permission; past times refused for reminders
  - *Choose a cue* on First action checks the step, then opens Cue. *Use this cue* saves step and cue together; the attempt waits (READY) and Now's *Start now* opens Action mode straight away
  - Choices made (Claude): the Reminder row waited for Task 20 (added there); the "if" part is typed in the bubble and the "then" part is the step, on its own line; a time alone means the next time the clock reads it; any time already gone is refused, reminder or not; cue text up to 240 characters; dates and times are kept in the phone's local time
  - iPhone: the picker opens under the row with Remove and Done. Android: the Material dialog, and a × removes a picked value
  - Files: `cue.tsx`, `src/features/cue/CueTimeRow.tsx`, `src/domain/cue.ts`, `chooseCue` in `usecases.ts`, cue drafts, "cue" art

- [x] **Task 20: Reminders** (M). Depends: 19.
  - [x] Off by default; permission asked only when switched on; if denied, cue still saves
  - [x] Generic text ("You have something planned"); quiet hours respected; cancelled on close/switch/delete
  - [x] Tap opens that duty, or Now if it's gone; Android channel created; no exact-alarm permission
  - [x] Records whether a start came from a reminder, a cue, or neither
  - Files: `src/device/notifications.ts`, `src/features/cue/*` + tests
  - Choices made (Claude): a reminder needs a time; a time in quiet hours is refused, not moved; Start now cancels the reminder (the cue stays); the switch starts off though the picture shows it on (rule wins); hiding it at Light/Independent waits for Task 23; Delete (Task 25) must also cancel every reminder
  - For later: Task 25 deletes `reminder` rows before `rescue_episode` (no cascade). Task 22: rest, blocked and archived closes can carry `promptSource: "cue"`, so "starts without a reminder" must count only real starts. Android without exact alarms delivers a reminder a few minutes late (checked in expo-notifications' Android code)
  - Phone-only checks (Checkpoint 4): a reminder going off, tapping it, Android channel. In Expo Go it shows as coming from Expo Go
  - Passed on iPhone 2026-12-05: reminder arrives and opens Now (app open and force-quit), Start now cancels it, denied path shows the note and Open settings. Android still unchecked

- [x] **Task 21: Resume and missed cues: RS09** (M). Depends: 18, 20.
  - [x] Interrupted → "Continue where you left off."; after 7 days away → one next action, no backlog
  - [x] Missed cue → offer new cue or remove; never more reminders
  - [x] At most one opted-in return message after a quiet week
  - Files: `src/domain/resume.ts`, `src/features/resume/*`, `src/features/duty/TaskCard.tsx`, `src/features/cue/reminders.ts`, migration `0002_return_message` + tests
  - Choices made (Claude): Resume is a version of the Now tab, not its own screen (the picture shows the Now tab selected). It shows when a step is active or started, when a waiting step's cue time has passed, or after 7 days with nothing saved. "Away" is counted from the last thing saved, so just opening the app doesn't reset it. Continue does what Now's Start now does. The missed-cue note (no picture shows it) sits under "No backlog to clear." with *Set a new time* and *Remove the time*; removing keeps the cue's words and the step. A timed cue is "missed" only 60 minutes after its time, and never once its reminder was tapped. The return message is pushed a week ahead each time the app is opened, moved out of quiet hours, and only set if the user opted in and the phone already allows reminders
  - For later: the return-message switch has no place yet; Task 24 (Notifications page) must add it. Until then it can't be switched on. Task 25 must also cancel the return message
  - Phone-only checks (Checkpoint 4): the return message going off, moving the date forward 7 days, a missed cue after a real reminder

- [ ] **Checkpoint 4:** reminder allowed, denied and tapped on your iPhone; date moved forward 7 days.

## Phase 5: Reflection, support, settings

- [x] **Task 22: Reflection: RS10** (M). Depends: 18.
  - [x] Real 7-day counts by local day: starts, finishes, missing outcomes, starts without a reminder
  - [x] Chart has labels and a text version; empty week handled kindly; no scores or praise
  - Files: `src/domain/reflection.ts`, `src/features/reflection/*`, `src/ui/useFreshRead.ts`, `(tabs)/reflection.tsx` + tests
  - Choices made (Claude): the week is today plus the 6 days before, from local midnight. A start counts on the local day of its confirmed start (`started_at`); a finish on the day it was recorded. "Without a reminder" means not from a tapped reminder, so cue starts count. "Missing outcomes" shows as "N starts with no outcome yet", a 4th row only when above 0 (not in the picture; the rule wins). An empty week says "Nothing here this week, and that's okay." A failed read says so with Try again, never zeros
  - Checked: about 2 ms for a year of data (1,000 attempts), every lookup on an index. Tests pass in Pacific/Auckland, America/Los_Angeles and UTC. The 4th row checked at 404 px: lines up with the others; Review support still reachable by scrolling. The empty-week line hides when anything finished this week, even from an older start
  - For later: *Review support* still does nothing until Task 23. The picture's heavier Fri/Sat/Sun labels aren't tied to any data, so the labels stay as they were
  - Phone-only checks: large text and VoiceOver on Reflection; the day rolling over at midnight with the app open

- [x] **Task 23: Support level: RS11** (M). Depends: 20, 22.
  - [x] Guided/Light/Independent change what's shown; each change records where it came from
  - [x] After 3 confirmed starts: one offer. Declining keeps the level. Never automatic
  - Files: `src/domain/support.ts`, `src/features/support/*`, `src/app/support.tsx`, migration `0003_support_offer`, changes in `usecases.ts`, `startRoute.ts`, `cue.tsx`, `first-action.tsx`, `(tabs)/reflection.tsx`, `(tabs)/settings.tsx`, `Art.tsx`, tokens (`subtitle-lg`, `radio`) + tests
  - Choices made (Claude): Guided = barrier questions, cue and reminders. Light = cue only, no barrier questions, no reminders. Independent = no barrier questions, no cue step, no reminders. The return message only at Guided (the opt-in is kept). Leaving Guided drops reminders not yet gone off; a tapped one stays as the record. The offer counts confirmed starts since the level was last set and comes once per level. From the offer, saving the same level is "no thanks"; Back is no answer. The Reflection banner shows only when an offer is due (the picture always shows it; the rule wins); at Light it says "Ready for fewer prompts?". Support level opens with the current level chosen. A Settings row (under Quiet hours, not in `12_Settings.png`) opens it until Task 24's page. Chosen radio uses a new `radio-on` colour: the picture's green in Light, a lighter green in Dark (7.2:1; `primary` there was 1.96:1)
  - Checked: the offer query takes about 3.5 ms with 1,000 attempts (owner index). At 404 px against `11_Support_Level.png`: cards and note within about 12 px, text widths within about 5 px. The Save button sits about 30 px lower (the shared button). The illustration keeps the person's real shape (the picture stretches her)
  - For later: Task 24 must keep the Support level row. Task 25 deletes must include `level_set_at` and `offer_declined_at`. One full-suite run had `outcome-test.tsx` fail once and pass on rerun (timing under load)
  - Phone-only checks: VoiceOver reads each level as a radio button, checked or not; Android ← arrow and press feel; large text on Support level; the return message gone after leaving Guided

- [x] **Task 24: Settings display: RS12** (M). Depends: 9, 20.
  - [x] Theme, text size (follows phone by default), notifications + test reminder, quiet hours; all survive restart
  - [x] Toggle's off colour `track` is only 1.58:1 on the screen (needs 3:1): give it an outline in `border-control`
  - [x] Help page with FAQ; Support level reachable from here
  - Files: `src/ui/Toggle.tsx`, `Notice.tsx`, `textSize.tsx`, `SegmentedControl.tsx`, `src/device/prefs.ts` (+ `.web.ts`), `src/domain/settings.ts`, `transaction.ts`, `src/features/settings/*`, routes `quiet-hours.tsx`, `notifications.tsx`, `help.tsx`, changes in `theme.tsx`, `Text.tsx`, `TextField.tsx`, `cue.tsx`, `notifications.ts`, every `fontScale` reader (now `useScreen()`), `(tabs)/settings.tsx`, `_layout.tsx` + tests
  - Choices made (Claude): theme and text size are kept on this phone only, never synced. Text size runs 80% to 200% in 9 stops with normal in the middle (as in the picture), plus the phone's own size; it changes live while dragging; "Use my phone's text size" goes back to following the phone. Quiet hours default to 22:00 to 07:00, save at once, and refuse the same start and end; reminders already set keep their times. The test reminder comes after 5 s and works at any support level. The return-message switch sits on the Notifications page, off below Guided with a line saying why. A Help row is added under Purchases (not in the picture). Notifications, Quiet hours and Help have no pictures, so they follow Support level's layout
  - Checked: 776 tests. At 404 px against `12_Settings.png`: Notifications row matches; the thumb's middle stop is proven by a unit test; lower rows sit about 30 to 50 px lower because of the Support level row (rule wins). At 200% text, nothing runs off the screen (the theme control now shrinks and wraps). Mutation checks caught: slider choose, the chosen text style, the return message refresh, the test-reminder cancel rule, and the "not saved" notice
  - For later: Task 25's Delete must also call `clearPrefs()`, cancel the test reminder, and update the Help answer about export and delete. Keep the Support level and Help rows. A theme or text-size save that fails still works until the app closes. The text-size slider can't tell screen readers the size (`@expo/ui`'s community slider takes only a label and an iOS-only hint): VoiceOver and TalkBack will probably say the thumb's place ("50%" at normal size). Fix with a SwiftUI slider and its `accessibilityValue` on iPhone, or by putting the size in the label
  - Phone-only checks: the slider's look and feel (SwiftUI on iPhone, Material on Android); what VoiceOver and TalkBack say on the slider (probably "50%" at normal size); the iOS switch's off outline; the permission prompt and the test reminder arriving; Android ← arrow and press feel; large text on the new pages

- [x] **Task 25: Privacy, export, delete** (M). Depends: 8, 20.
  - [x] Privacy page says what's stored; consent defaults off
  - [x] Export readable JSON + CSV through the share sheet; temporary files removed
  - [x] Export only includes the guest's own rows: the removed test screen may have left rows under owners starting `probe`
  - [x] Delete confirms, cancels reminders, wipes all tables and drafts, returns to Welcome
  - [x] The outbox keeps every old version of private text and nothing empties it in v1.0: decide whether to keep only the newest unsent copy
  - [x] Decide whether phone backups (Google and iCloud) may hold the database; Android allows it by default
  - Files: `src/domain/privacy.ts`, `src/features/privacy/*` (`csv.ts`, `useExport.ts`, `useDeleteAll.ts`), `src/device/exportFile.ts` (+ `.web.ts`), routes `privacy.tsx`, `export.tsx`, `delete.tsx`, `src/ui/PageHeading.tsx`, `Answers.tsx`, `Notice.tsx` (`announce`), `queue()` in `repositories.ts`, migrations `0004_outbox_record` and `0005_outbox_newest_only` (folds copies saved before this task), `cancelEverything` in `notifications.ts`, `forget` in `ProfileProvider.tsx`, `app.json` (`android.allowBackup: false`), packages `expo-file-system` + `expo-sharing` + tests
  - Choices made (Claude, not confirmed): Export has two buttons (JSON, CSV), because the share sheet takes one file at a time. JSON is grouped by table with plain names; CSV is one row per attempt in plain words, every cell quoted, and cells that start with = + - @ get a leading ' so a spreadsheet can't run them. Both leave out the outbox, reminder ids and half-typed drafts. Files go in `cache/export`, emptied before and after each share and on Delete. Delete asks on the page (not a pop-up alert), removes every row of every table for every owner in one go, queues nothing for sync, then compacts the file (VACUUM) and empties the WAL, cancels every scheduled and showing notification, clears theme and text size, the timer and export files, and returns to Welcome in Light. If the wipe fails nothing is deleted. Consent: no rows are made and no switches added for features that don't exist; Privacy reads the table, so it shows "Off". The outbox keeps only the newest unsent copy of a record, with the oldest unsent base revision. Android's cloud backup leaves Reshit out (`allowBackup: false`), but on Android 12+ some makers still allow phone-to-phone transfer, and Privacy says so; iPhone backups (iCloud or a computer) can include it, and Privacy says so too
  - Checked: 824 tests. In the browser: Privacy, Export (both files read back: real data, plain words, only this guest) and Delete (Dark → Welcome in Light, display settings gone, browser Back lands on Welcome, a fresh guest exports empty lists, no console errors). Mutation checks caught: a skipped table, no formula guard, no owner filter, no reminder cancel, no outbox collapse, no VACUUM, no theme reset, no text-size reset. At 404 px in Dark at 200% text: all three pages wrap cleanly and every button stays reachable ("Off" drops under "Usage analytics"). These pages have no pictures, so they follow Help's layout
  - Flaky test: one full-suite run (2026-12-06) had "Finish for now asks what happened" fail once; `action-test.tsx` and `outcome-test.tsx` pass alone (same timing-under-load issue as Task 23)
  - Note: the `.sql` migration files are inlined by a Babel plugin whose cache doesn't notice a changed `.sql` file. After editing one, run `npx jest --clearCache` and start Expo with `--clear`, or the old text is used (and a phone would mark the migration done)
  - For later: Purchases is still shown and does nothing; it must be built or hidden before release. Delete uses an in-page question; the phone's own alert is the other option if wanted
  - Phone-only checks: the share sheet on iPhone and Android (Save to Files, Mail) and that the file opens; on Android, that the share target has the file before it's removed (when the share sheet reports back isn't documented); `allowBackup` (only a store or dev build, not Expo Go); VoiceOver hearing the Delete question and export notes; reminders really gone after Delete

- [ ] **Checkpoint 5:** every screen reviewed on your iPhone in light, dark and largest text.

## Phase 6: Ready for testers

- [ ] **Task 26: Quality pass** (M). Depends: all. *Browser part done 2026-12-08; two parts wait (below).*
  - [x] Design `QA-CHECKLIST.md` gone through: results in [`qa-checklist.md`](qa-checklist.md); reduced motion; small screen (360 and 390 px)
  - [ ] VoiceOver through the whole flow (phone only: Checkpoint 5)
  - [x] Upgrade from the first migration tested (`src/db/__tests__/upgrade-test.ts`)
  - [ ] Cold start under 3 s measured on a release build (needs a build: waits for your OK, Task 27)
  - [x] Purchases row hidden (v1.0 sells nothing)
  - Files: `src/ui/Text.tsx` (`BIG_TEXT_MAX`), `src/features/support/LevelChoice.tsx`, `src/app/cue.tsx`, `(tabs)/settings.tsx`, `scripts/web-test-proxy.js` (`/__frame?w=360`), `src/db/testing/test-db.ts`, `tasks/qa-checklist.md` + tests
  - Fixed: at 360 px and 200% text, big titles split words ("happene/d?"). Titles, headings and buttons now grow only up to 48 px; the Support level card puts its circle above the words when the screen is narrow for the text size. The cue box was 31 px tall to tap; the whole card now taps into it, and its typed words follow the same 48 px limit as the step under them
  - Fixed after your iPhone check (Reflection): the violet "Your last 7 days" card ended below the picture and its words spilled past the curve on phones narrower than 404 px. The words now scale with the card and picture (`scaleBy` on `Text`), the card is as tall as the picture (166 design px), and the curve is retraced from `10_Reflection.png`. Checked at 360, 390, 393, 402, 404 and 430 px: bottoms level, every line inside the shape with 9 px or more to spare. With bigger text the card grows past the picture and the words wrap before the curve
  - Fixed after your second iPhone check: "and" still fitted on the first line, touching the curve. An undefined `paddingRight` probably wiped out `pr-3` on iPhone (the browser kept it), and iPhone draws Nunito a little narrower than Chrome. The padding key is now left out, and the line has a fixed width (232 design px) that breaks before "and" in Chrome and with a 4% narrower font. The first line ends 15 to 27 px before the edge
  - Choices made (Claude): 48 px limit (about 3x body text); the phones' own switches are kept though Apple's is 51x31; Purchases hidden, not built
  - Checked: 843 tests, lint, typecheck. Every screen at 360 and 390 px (and Now, Support level, Settings, Reflection, Action and Outcome at 404 and 430 px), Light and Dark, 100% and 200%: nothing past the edge, no split words, contrast passes as drawn, every control named, picked states announced. Breaking the update order on purpose fails 5 upgrade tests; removing the card tap fails its test
  - Not checked here: start-up time (the splash alone is held 1.5 s of the 3 s budget), keyboard, safe areas, Android back, real VoiceOver and TalkBack
  - Phone-only checks: tapping inside the cue box still moves the cursor normally (the card around it is now tappable); large text on Outcome, Support level and Resume, including iPhone's biggest accessibility sizes (about 310%, beyond the 200% tested here)

- [ ] **Task 27: Brand and release setup** (M). Depends: 26.
  - [x] Splash matches `00_Splash.png`
  - [x] App icon from the vector logo in `assets/brand`; Expo icon removed
  - [x] App IDs and EAS profiles ready. **Building or submitting waits for your separate OK**
  - [x] Nunito's licence notice (OFL-1.1) is included in the app
  - [x] Privacy policy drafted (`docs/privacy-policy.md`); needs a date, a contact email and a web address before Play
  - Files: `app.json`, `eas.json`, `scripts/make-icons.js`, `assets/images/{icon,android-icon-foreground,android-icon-monochrome,favicon}.png`, `src/app/licences.tsx`, `src/strings/licences.ts`, `src/app/help.tsx`, `docs/privacy-policy.md` + test
  - Name "Reshit"; app ID `com.reshit.app` (your choice, Android and iOS; it can never change after the first upload). Icons are drawn from `Reshit_Icon.svg` by `node scripts/make-icons.js` (macOS Quick Look, no new tools): a cream 1024 px app icon with no see-through layer, an Android foreground kept inside the safe circle, and a one-colour R for Android 13 themed icons. The Expo starter icons and the blue `#E6F4FE` background are gone
  - `eas.json`: `preview` makes an APK to install on your Android phone; `production` makes the AAB Play wants. Version numbers are kept by Expo's servers and go up by one on each production build (`appVersionSource: remote`, `autoIncrement`), Expo's recommended setup
  - `expo-doctor` asked for 3 small package updates (`expo` 58.1.1, `expo-router` 58.0.34, `@expo/ui` 58.1.0); done with `npx expo install --fix`. 20/20 checks pass
  - Help ends with a Font note and "Read the licence", which opens Licences: Nunito's licence word for word, only re-wrapped for a phone
  - Checked: 844 tests, lint, typecheck; Help and Licences in the browser at 393 px
  - Not checked here: the icon on a real Android home screen (round, squircle and themed shapes)
  - Your Android phone, in Expo Go (2026-12-11): back gesture, ← arrow, keyboard, screen edges and largest font size all pass. Test reminder failed inside Expo Go's own notifications code (`setNotificationChannelAsync`: NullPointerException); Reshit caught it and showed "test not sent". Expo limits notifications in Expo Go on Android, so recheck on the preview APK
  - Preview APK (EAS build d93bcf87, versionCode 1) on your Android phone (2026-12-11): home-screen icon, the name "Reshit", splash and start-up, and the test reminder all pass. The reminder failure was Expo Go only
  - First Play build (EAS build e23c71a4, production AAB, versionCode 2) finished 2026-12-11. First upload to Play's Internal testing is done by hand in Play Console

- [x] **Task 28: Design pass with the design skills** (S). 2026-12-14. Skills: `impeccable`, `ui-ux-pro-max`, `no-ai-design-slop`, `animate-expo`. Pictured screens left as drawn; looked at screens with no picture (Privacy, Export, Delete, Help, Notifications, Quiet hours) and states the pictures don't draw (first visit, empty Reflection), at 404 px in Light; Delete also in Dark
  - Fixed (P1): a brand-new user saw "Welcome back… Continue where you left off." Before any task has ever been added, the banner now says "Welcome. / No backlog to clear." and "Start with one small thing." (`hasAnyDuty` in `src/db/repositories.ts`). A finished task still counts, so a returning user keeps the picture's words
  - Fixed (P1): "Yes, delete everything" wore the encouraging green. New `danger` colour (Light `#B42318`, Dark `#C4301F`; white text 6.57:1 and 5.54:1; shape 3.38:1 on the dark screen) and a `danger` button kind, used only there. Your choice; no picture shows it
  - Fixed (P2): Export's words made plain: "Times use world time (UTC)…" and "the phone's internal reminder codes" (not "reminder settings": cue times *are* exported)
  - Kept by your choice: the 180 ms tab fade (`animate-expo` prefers none for tabs)
  - Already right, no change: press-in (0.97, 120 ms, strong ease-out, Reduce Motion), haptics (iPhone only, one per action, never alone), empty Reflection's words, no emoji icons, one main button per screen
  - Open (P3): `CADisableMinimumFrameDurationOnPhone` (120 Hz animations on newer iPhones) isn't in `app.json`; Expo may set it by default. Check on the next iOS build. No buzz when everything is deleted (`animate-expo` suggests a medium one); left as is
  - Checked: 848 tests, lint, typecheck; making `hasAnyDuty` wrong on purpose fails 2 tests. Browser: first-visit banner (Light), Delete (Light and Dark), Export words (Light). Not checked here: Rest and Blocked, 360 px, 200% text, the new banner in Dark
  - Your phone (2026-12-14): the red Delete button shows

- [ ] **Checkpoint 6:** full acceptance list below passes.
