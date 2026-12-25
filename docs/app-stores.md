# Getting the game into the App Store and Google Play

The apps are the same game in a native shell (Capacitor 8). Website and apps share accounts and rooms.
Store rules below were read on 25 December 2026. They change: open the linked page before you submit.

## Build it

Needs Node 22 and pnpm. Put `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` (the same two values Vercel has), then:

    pnpm install
    pnpm app:build            # builds the game and copies it into android/ and ios/
    npx cap open android      # Android Studio
    npx cap open ios          # Xcode 26, Mac only

Run `pnpm app:build` again after every change to the game. Raise the version in `android/app/build.gradle`
(`versionCode`, `versionName`) and in Xcode (Version, Build) for every upload.

**Before the first upload, decide on the app ID: `com.sevensinscardgame.app`.** It can never change afterwards.
It is in `capacitor.config.ts`, `android/app/build.gradle` and the Xcode project.

### Signing (Android)

Make an upload key once, keep it and its passwords somewhere safe outside this repository:

    keytool -genkey -v -keystore android/upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload

Then create `android/keystore.properties` (git ignores both files):

    storeFile=upload.jks
    storePassword=...
    keyAlias=upload
    keyPassword=...

`cd android && ./gradlew bundleRelease` then makes a signed `app-release.aab` for Google Play.

### Signing (iPhone)

In Xcode: App target > Signing & Capabilities > choose your team. Then Product > Archive > Distribute.

## What only you can do

| | Apple | Google |
|---|---|---|
| Account | Apple Developer Program, paid yearly | Play Console, US$25 once |
| Machine | A Mac with Xcode 26, or a cloud build service | Any computer |
| Waiting | App review | A personal account opened after 13 Nov 2023 needs a closed test: 12 testers, opted in for 14 days in a row |

For Google: start collecting the 12 testers now. It is the longest wait.

## Listing text (draft)

- **Name:** 7 Deadly Sins Card Game. "The Seven Deadly Sins" is also a manga and game series with its own apps in both
  stores. Search both stores and take advice on the name before you pay for anything built on it.
- **Subtitle / short description (max 80 in Play):** Every card you play keeps growing. Pick a sin. Outlast three rivals.
- **Category:** Games > Card
- **Description:**

  > Four sinners walk in. One walks out.
  >
  > In 7 Deadly Sins a card is not spent when you play it. It lands, and then it lands again, harder, at the end of every rite.
  > Stack curses on a rival, feed them, or cut your own losses before they bury you.
  >
  > - Seven sins, each with its own way to win
  > - 424 cards
  > - Two to four players: friends with a room code, or computer rivals
  > - Build a 30-card deck around the way you want to win
  > - Vows, debts and pacts, and a price for breaking them
  > - A campaign of twenty-one trials
  >
  > Free. No ads and nothing to buy.

- **Support:** sinners@7sinscardgame.com
- **Privacy policy:** https://www.7sinscardgame.com/privacy
- **Account deletion (Play asks for it):** https://www.7sinscardgame.com/delete-account

## Pictures

- `store/appstore-icon-1024.png`, `store/play-icon-512.png`, `store/play-feature-1024x500.png`
- `store/iphone/` 1206 x 2622, `store/android/` 1080 x 1920

The app is iPhone only for now, so no iPad pictures are needed.

## Privacy answers (both stores)

| Question | Answer |
|---|---|
| Collected, linked to the person | Email address (only with an account), user ID, player name, game and deck data |
| Used for | Running the game and the account. Nothing else |
| Shared, sold, used for tracking or ads | No |
| Encrypted on the way | Yes |
| Can people delete it | Yes: in the app under Account, and on the page above |

The app contains no analytics and no ads. If you add either, these answers change.

## Age rating

Answer the questionnaires honestly: fantasy violence and horror themes (demons, skulls, blood), frequent; no gambling,
no real money, no sexual content beyond how some characters are drawn: look at the Lust cards before you answer that one.
Players can type a name others in the room see. The privacy policy says 13 and over.

## Choices made for the stores

- **Other players' decks and comments are not in the app.** Both stores require reporting, blocking and moderation for
  content by users. Build those first, then add the pages back (`WEB_ONLY` in `client/src/components/SigilMenu.tsx`).
- **No Google or Discord sign-in.** Those buttons were "coming soon" and are hidden in the app. When you switch them on
  for iPhone, Apple also wants a private option such as Sign in with Apple.
- **Email links** (confirm, reset password) open the website. People then sign in inside the app.
- **Apple may say it is "a repackaged website"** (rule 4.2). In your review notes, point at the title screen, the practice
  duel and the campaign, which a reviewer can play alone, and say that no account is needed.

## Before you submit

- [ ] Play a full game on a real iPhone and a real Android phone
- [ ] Make a test account, then delete it in the app, and check in Supabase > Authentication that it is gone
- [ ] Run `docs/effect-types-migration.sql` in Supabase if you have not yet: wards and lasting effects need it

## Sources

- https://developer.apple.com/app-store/review/guidelines/
- https://developer.apple.com/news/upcoming-requirements/
- https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
- https://support.google.com/googleplay/android-developer/answer/11926878 (Android version)
- https://support.google.com/googleplay/android-developer/answer/14151465 (12 testers)
- https://support.google.com/googleplay/android-developer/answer/13327111 (account deletion)
- https://support.google.com/googleplay/android-developer/answer/9876937 (content by users)
- https://support.google.com/googleplay/android-developer/answer/9866151 (pictures)
