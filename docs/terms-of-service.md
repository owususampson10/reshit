# Reshit Terms of Service

Effective date: 11 December 2026

These terms are an agreement between you and Sampson Owusu ("we", "us"). They cover the Reshit app ("Reshit" or "the app"). By installing or using Reshit, you agree to them. If you don't agree, please don't use the app.

## 1. What Reshit is, and what it isn't

Reshit helps you take one small, real first step on something you are avoiding. You write down a task, say what is in the way, choose a step and a cue, and record what happened.

Reshit is a self-help tool. **It is not medical, psychological or professional advice, and it is not a substitute for care from a qualified professional.** If you are in crisis or worried about your health, contact a professional or your local emergency services.

## 2. Who can use Reshit

You must be at least 13 years old to use Reshit. If you are under the age of majority where you live, a parent or guardian should agree to these terms with you.

## 3. No account

Reshit has no account, sign-up or password. The app works only on your device, and everything you enter stays there. You are responsible for who can use your device.

## 4. Your content

Everything you write in Reshit (tasks, steps, cues, notes and settings) is yours. It is stored only on your device. It is not sent to us, and we cannot see it, so we claim no rights to it and no licence over it.

Because your content exists only on your device, **you can lose it**. This can happen if you delete the app, use **Delete all data**, lose or reset your device, or move to a new device. On Android, Reshit's data is left out of Google's cloud backup. Use **Export data** (in Settings) to keep your own copy. We cannot recover lost content.

**Delete all data** (in Settings) permanently removes your content from the device and cancels every reminder. It cannot be undone.

## 5. Suggestions in the app

Reshit may show short suggestions, such as a smaller first step, based on the obstacle you pick. They are fixed ideas written in advance. They are not made by artificial intelligence, and they are not tailored advice about your circumstances. You decide whether to follow them.

## 6. Reminders

If you turn reminders on, your device creates them; they are not sent from a server. A reminder needs your device's notification permission, a set time and the Guided support level, and it can't be set inside your quiet hours. Your device's settings, battery saving or operating system can delay or stop a reminder. **Don't rely on Reshit for anything time-critical.**

## 7. Price

Reshit is currently free. It has no purchases, subscriptions or ads. If we ever add something paid, we will show the price and terms in the app before you can buy anything.

## 8. Licence to use the app

We give you a personal, non-exclusive, non-transferable, revocable licence to install and use Reshit on devices you own or control, for your own non-commercial use, under these terms. You agree not to:

- copy, sell or redistribute the app, or present it as your own;
- remove or change any copyright, trademark or licence notice in it;
- use the app in a way that breaks the law.

Parts of Reshit come from third parties under their own licences. For example, the Nunito font is used under the SIL Open Font License 1.1, which you can read in the app under Help → Licences. Where a third-party licence gives you rights, nothing in these terms takes them away.

## 9. Our intellectual property

The Reshit name, logo, artwork and app design belong to Sampson Owusu or the people who licensed them to him. These terms don't give you any right to use them except as part of using the app.

## 10. App stores

You got Reshit from an app store, such as Google Play or the Apple App Store. That store's own terms also apply to your download and to updates. The store is not responsible for Reshit or for supporting it.

## 11. Changes to the app

We may change, update or stop offering Reshit at any time. An update may add or remove features. If we stop offering the app, the copy on your device may keep working, but we won't fix or support it.

## 12. Ending these terms

You can stop using Reshit at any time by deleting it. Deleting it removes your content from the device (see section 4).

These terms end automatically if you break them. When they end, you must stop using the app and delete it. Sections 4 and 12 to 17 continue after the terms end.

## 13. No warranty

Reshit is provided **"as is" and "as available"**, without warranties of any kind, whether express or implied. This includes warranties of merchantability, fitness for a particular purpose and non-infringement. We do not promise that the app will be error-free, that reminders will arrive, or that your content will never be lost. Some places don't allow these exclusions, so some of them may not apply to you.

## 14. Limit of liability

To the fullest extent the law allows, we are not liable for any indirect, incidental, special, consequential or punitive damages, or for lost data, lost profits or missed deadlines, arising from your use of Reshit. Our total liability for any claim about the app is limited to USD 50 (Reshit is free). Nothing in these terms limits liability that cannot be limited by law, such as liability for fraud or, where applicable, for death or personal injury caused by negligence.

## 15. Your consumer rights

If you are a consumer, you may have rights under the laws of your country that these terms cannot change. Nothing in these terms affects those rights.

## 16. Governing law and disputes

These terms are governed by the laws of the Republic of Ghana. Any dispute will be handled by the courts of Kumasi, Ghana, unless the consumer law where you live gives you the right to bring it in your local courts. Before going to court, please contact us so we can try to resolve it informally.

## 17. Changes to these terms

We may update these terms. If we do, we will post the new version at https://docs.google.com/document/d/e/2PACX-1vRrdbnuc-EaxY3tLojJaPOuiy0EILWS51W1URTLAln7B_GIToGPr5x45WqHPNOcKuObkIOxCgf5g71d/pub with a new effective date, and, for important changes, tell you in the app or the store listing. If you keep using Reshit after a change takes effect, you accept the new terms.

## 18. General

If any part of these terms can't be enforced, the rest still applies. If we don't enforce a right, we haven't given it up. You may not transfer these terms to anyone else; we may transfer them as part of a sale or reorganisation of the app. These terms, together with the Privacy Policy (https://docs.google.com/document/d/e/2PACX-1vQzcNsQ_1Hhr1L9l6-uXr83PTU1F7UNcPsfgiW-Tiq7FeB1mAhVLut92VxUNZ_8Krmh8wXlRtpaHNVI/pub), are the whole agreement between you and us about Reshit.

## 19. Contact

Sampson Owusu
Kumasi, Ghana
osampson738@gmail.com

---

## Reviewer notes (remove before publishing)

**Evidence behind each section.** Every claim above was checked against the code on 2026-12-08:

| Claim | Where the code shows it |
|---|---|
| No account, no sign-in | `src/features/profile/ProfileProvider.tsx:32` creates a local "guest" owner; no login, password or auth code anywhere in `src/` |
| Content stays on the device; nothing is sent | No `fetch`, sockets or other network code in `src/`. The `outbox` table (`src/db/repositories.ts:70-100`) only queues changes for a future sync; nothing sends them. Analytics and sync consent start off (`src/domain/privacy.ts:169`, `src/strings/en.ts` "Reshit has neither today") |
| Android cloud backup excluded | `app.json` `"allowBackup": false` |
| Export and Delete all data | `src/domain/privacy.ts:31` (`exportData`), `:138` (`deleteAllData`); screens `src/app/export.tsx`, `src/app/delete.tsx` |
| Suggestions are fixed, not AI | `src/domain/barriers.ts:17-28`: a fixed table of 2 suggestions per obstacle; no AI or model packages in `package.json` |
| Reminders are local, and their limits | `src/device/notifications.ts:66, 104, 128` (`scheduleNotificationAsync`, on the device); the limits come from the in-app Help answer in `src/strings/en.ts` |
| Free; no purchases | `src/app/(tabs)/settings.tsx:75`: the Purchases row is hidden, "v1.0 sells nothing"; no billing package in `package.json` |
| Font licence | `src/app/licences.tsx`, `src/strings/licences.ts` (SIL OFL 1.1) |
| Input limits | `src/domain/validation.ts:1-7` (title 160 characters, note 1,000 characters). These are length limits, not use rules, so the terms don't mention them |

**Left out on purpose**, because Reshit doesn't have them: account rules, suspending accounts, payment and refund terms, AI output terms, user-to-user content or moderation, and an indemnity (Reshit has no shared content or account, so an indemnity has little to cover; your lawyer may still want one).

**Assumptions to confirm:**
1. **Publisher:** Sampson Owusu, personally, Kumasi, Ghana; contact osampson738@gmail.com (confirmed 2026-12-08).
2. **Minimum age:** 13 (confirmed). Google Play's target-audience form must say 13 and over.
3. **Governing law and courts:** Ghana; courts of Kumasi (confirmed). A Ghanaian lawyer should check that a fixed liability cap and the courts clause hold up under Ghana's law, and whether Ghana's Data Protection Act 2012 (Act 843) asks anything of an app that collects no data.
4. **Liability cap:** USD 50 (confirmed). Some countries' consumer laws don't allow a cap; section 15 covers that.
5. **iOS:** if Reshit goes on the App Store, Apple requires certain terms. Either use Apple's standard EULA or add Apple's required terms here.

**Found while checking: the repo's `LICENSE` file is Expo's starter licence** ("MIT License, Copyright 650 Industries, Inc. (aka Expo)"). It was copied in by the project template. If the code is ever made public, that file would offer Reshit's code under MIT in Expo's name, which conflicts with section 9. Replace or delete it unless you mean to open-source Reshit.

**Have a qualified lawyer review this draft before publishing it.** This draft is a starting point, not legal advice. Consumer-protection and liability rules differ by country.
