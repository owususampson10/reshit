# Design QA checklist: results (Task 26, 2026-12-08)

The list is `QA-CHECKLIST.md` from `Reshit Design System.zip`. Each line says **pass**, **fixed**, **phone** (only a real phone can prove it) or **N/A**.

How it was checked: the app ran in Chrome inside a frame 360 and 390 px wide (`http://localhost:8090/__frame?w=360`, added to `scripts/web-test-proxy.js`). A script in the page looked for text past the edge, words split across lines, tap areas under 48 px, controls without a name, and text contrast against what is really behind it. Every screen was checked: Now, Resume, Reflection, Settings, Privacy, Export, Delete, Help, Notifications, Quiet hours, Support level, Add a task, Barrier, First action, Cue, Action, Outcome, Rest and Blocked.

| # | Item | Result |
|---|---|---|
| 1 | Compare with the pictures at 360 and 390 | **pass**. No text past the edge and no sideways scrolling at either width, at 100% and 200% text. Also checked at 404 and 430 px at 200%. Side-by-side with the pictures was done at 404 px in each screen's own task |
| 2 | Colours, sizes, spacing, radius from tokens | **pass**. No raw colours in screens. The only hex values are the splash and logo artwork (`Splash.tsx`, `Logo.tsx`), which are fixed brand art |
| 3 | One main button; quiet second ones; no extra tabs | **pass** |
| 4 | Pictures reused, right shape, nothing cut off | **pass**. Pictures hide before text does at large sizes |
| 5 | 48 targets; picked state not shown by colour alone | **fixed**: the cue box was 31 px tall; the whole purple card now taps into it (141 px). Picked states: outcome and barrier show a tick, support level a dot, theme bold text. **Known difference**: the iOS and Android switches are the phones' own controls (Apple's is 51×31). They are kept because the native-feel rule prefers the phone's own switch |
| 6 | 200% text and keyboard open; scrolls, nothing cut off | **fixed**: at 360 px and 200%, big titles split words ("happene/d?", "Independe/nt", "Continu/e"). Titles, headings and buttons now grow only up to 48 px (`BIG_TEXT_MAX` in `src/ui/Text.tsx`), and a Support level card puts its circle above the words when the screen is narrow for the text size. Keyboard: **phone** |
| 7 | Contrast in light and dark, as drawn | **pass**. Every visible text on every screen meets 4.5:1 (3:1 for big text) in both themes. The cue box's hint "After breakfast" is 5.49:1 in Light and 6.33:1 in Dark. Focus rings: **phone** |
| 8 | Screen reader: labels, roles, values, picked state; art ignored | **pass** in the browser: every control has a name, and every choice says whether it is picked. Real VoiceOver and TalkBack: **phone** (Checkpoint 5) |
| 9 | Typing kept after a retry; offline notice quiet; loading only when real | **pass** (drafts since Task 13). Offline notice: **N/A**, the app never goes online |
| 10 | No guilt, backlog, streaks, points, religion, fake progress | **pass**. "No backlog to clear." is the only use of "backlog", and it says the opposite of guilt |
| 11 | Before and after starting can't both show | **pass**: *I've started* is replaced by *Finish for now* |
| 12 | No permission asked before reminders are switched on | **pass**: only the Cue switch, the return-message switch and the test reminder ask |
| 13 | Safe areas, Android back, real devices | **pass on Android** (your phone, Expo Go, 2026-12-11): back gesture, ← arrow, keyboard, screen edges, largest font. iPhone: **phone** |
| 14 | Note approved differences; bump the version only after review | Differences are in `tasks/plan.md`. Version stays 1.0.0 |

Also checked in Task 26:
- **Reduce Motion**: all 3 animations (press-in, theme fade, tab fade) check it, with tests (`transition-test`, `tabs-fade-test`, `native-feel-test`).
- **Upgrade from the first version**: `src/db/__tests__/upgrade-test.ts` fills a 0000-only database, updates it, and checks that nothing is lost, the tables match a fresh install, and the rules still hold.
- **Purchases** is hidden. v1.0 sells nothing.
