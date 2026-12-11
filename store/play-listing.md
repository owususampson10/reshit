# Google Play listing and form answers

Copy each part into Play Console. Every claim matches what the app does (checked against the code, 2026-12-09).

## Store listing (Main store listing)

**App name** (30 characters max):
Reshit: Start what matters

**Short description** (80 characters max):
Stuck on a task? Take one small, real first step now. No account, no tracking.

**Full description:**

Reshit is a gentle rescue for the moment you are avoiding a task.

You know the one: it's been sitting there, and every time you think about it, you find something else to do. Reshit helps you take one small, real first step on it now, and slowly need less help to start on your own.

HOW IT WORKS
• Name the task that matters right now.
• Say what's in the way: it's unclear, too big, scary, unpleasant, you're distracted, something is missing, or you need rest.
• Make it doable: turn it into one simple next step.
• Set a cue with an if/then plan, like "After breakfast, I open the form."
• Go do the work, then say honestly what happened.

Only tapping "I've started" counts as a start. A timer running never does.

SUPPORT THAT STEPS BACK
Choose how much help you want: Guided asks what's in the way, offers a cue and allows reminders. Light gives a cue only. Independent gives no prompts. Change it any time.

KIND BY DESIGN
• No streaks, no points, no guilt, no backlog to clear.
• Rest is part of it: pausing on purpose is a real choice.
• "Your last 7 days" gives a quick look at your progress.

PRIVATE BY DESIGN
• No account, no sign-up.
• Everything you write stays on your phone. Nothing is sent anywhere.
• Reminders show the same plain words, so nothing about your task appears on a locked screen.
• Quiet hours, and no reminders unless you turn them on.
• Export your data as JSON or CSV, or delete it all, any time.

COMFORTABLE TO USE
Light and Dark themes, adjustable text size, and screen-reader support.

Reshit is a self-help tool, not medical or psychological advice.

**App category:** Productivity
**Tags (pick up to 5 that Play offers):** Productivity, Habits, To-do list, Planner, Self-improvement
**Contact email:** osampson738@gmail.com
**Privacy policy URL:** https://docs.google.com/document/d/e/2PACX-1vQzcNsQ_1Hhr1L9l6-uXr83PTU1F7UNcPsfgiW-Tiq7FeB1mAhVLut92VxUNZ_8Krmh8wXlRtpaHNVI/pub
**Terms of Service:** https://docs.google.com/document/d/e/2PACX-1vRrdbnuc-EaxY3tLojJaPOuiy0EILWS51W1URTLAln7B_GIToGPr5x45WqHPNOcKuObkIOxCgf5g71d/pub

## Graphics

| Play asks for | File |
|---|---|
| App icon, 512 × 512 | `store/icon-512.png` |
| Feature graphic, 1024 × 500 | `store/feature-graphic.jpg` |
| Phone screenshots, 2 to 8 (1080 × 1920) | `store/screens/01-now.jpg` to `06-support_level.jpg`, in that order. Made from the design pictures the app was built to match, without the iPhone status bar. Settings is left out: its picture shows a Purchases row the app hides. Remake with `node scripts/make-store-screens.js` |

Remake the icon and banner with `node scripts/make-store-art.js` (on the Mac) if the logo changes.

## App content forms (Policy → App content)

**Privacy policy:** the published link.

**Ads:** No, the app has no ads.

**App access:** All functionality is available without special access (no login).

**Content rating (IARC questionnaire):**
- Category: "All other app types" (utility/productivity).
- Violence, sexual content, bad language, drugs, gambling: No to all.
- Users can talk to each other or share content with other users: No.
- Shares the user's location: No.
- Allows digital purchases: No.
Expected result: suitable for everyone (for example, PEGI 3 / Everyone).

**Target audience and content:** ages **13–15, 16–17 and 18+**. Not under 13 (matches the terms). Answer "No" to "Could the app unintentionally appeal to children?" The app has no characters or games aimed at children.

**Data safety:**
- Does your app collect or share any of the required user data types? **No.**
  (Everything stays on the phone. Google counts data as "collected" only when it leaves the device; Reshit has no network code.)
- Is all user data encrypted in transit? Not applicable: nothing is sent.
- Can users request that their data be deleted? Shown as "No data collected", so Play may not ask. In the app, Settings → Delete all data removes everything.

**News app:** No. **Government app:** No. **Financial features:** None. **Health apps declaration:** none of the listed health features (Reshit is a productivity tool, not a health or medical app).

**Notifications:** the app asks for notification permission (Android 13+) only when you turn a reminder on. It uses inexact alarms only; the exact-alarm permissions are blocked in `app.json`, so no exact-alarm declaration is needed.

## Release plan

1. Internal testing: upload the first AAB by hand, add yourself as a tester.
2. Closed testing: if Play requires it for your account (new personal accounts: 12+ testers for 14 days), invite testers here.
3. Production: when Play allows, roll out to all countries.
