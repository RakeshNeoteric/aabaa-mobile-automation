# Aabaa mobile QA: analysis, coverage and implementation plan

Status: **proposal, awaiting approval.** No new scripts are written until this is approved.
Date: 2026-12-07. Environment: dev only (`com.aabaa.kut.dev`, `aabaa-core` dev on Render).

---

## 1. What was analysed

| Repo | What it is | Key facts for testing |
|---|---|---|
| `aabaa-entrytud-ui` (KUT) | Flutter app for residents | 66 feature modules. `dev` flavour → `com.aabaa.kut.dev`. 7 languages. 2,090 English strings |
| `aabaa-tud-ui` (TUD) | Flutter app for Tuds (service providers) | 20 feature modules (auth, account creation, kutcoms, catalogue, chat, calls, subscription, referral…). 7 languages. 3,859 strings. **No build available yet** |
| `aabaa-core` | Spring Boot + PostgreSQL | 145 controllers, ~820 endpoints, 322 JPA entities, `ddl-auto: validate`. OpenAPI (springdoc). Backend messages in 7 languages (`i18n/messages_*.properties`), chosen by `Accept-Language` |
| User stories | `docs/USER_STORIES_MOBILEWRIGHT.md` | 13 epics, ~59 stories (US-1.1 … US-13.x), KUT app only. **No user stories for the TUD app** |

Supported languages (both apps, from the `.arb` files): **en, hi, te, ta, kn, ml, bn**. None are right-to-left, so RTL testing is **not applicable**.

## 2. Findings so far (to be logged in the Defect Tracker)

Found by running the app on the Android emulator and reading the source. Nothing was changed in either.

| # | Type | Finding |
|---|---|---|
| D-01 | Bug | ⋮ menu for a user with no Kutcom calls `/api/v1/tuds//menus/for-kut` (empty id) → 400 → "Something went wrong" |
| D-02 | Accessibility | Field errors are drawn but not exposed to accessibility/automation: name, email, login, "Kutcom name is required", "Location is required", "House number is required" |
| D-03 | Accessibility | Unlabelled controls: OTP boxes, terms checkbox, contact selection circles, ☰ menu icon, header icons. Nearby Kutcom card names are also hidden |
| D-04 | Story gap | Aabaa Number: Confirm without choosing accepts the pre-filled number. The story expects an error |
| D-05 | Privacy | The Aabaa number is the mobile number with 2 digits inserted (e.g. 9568956701 → 956895167011) |
| D-06 | Security | Fast2SMS API key hardcoded in `aabaa-core` `application-dev.yml` |
| D-07 | Possible bug | TudBook card shows "Add a Tud" / "Your TudBook is empty" after adding 2 Tuds (to verify: they were non-Aabaa contacts) |
| D-08 | Validation | Join-Kutcom house number has no length limit (40+ characters accepted) |
| D-09 | Story gap | Join flow: the story's "Join {name}?" confirm dialog exists as a string but is never shown. Duplicate house number shows the raw backend message (code TODO) |
| D-10 | Doc mismatch | "Congratulations !!!" vs story "Congratulations!". Tapping the "I accept the" text doesn't tick the box |
| D-11 | Localisation | KUT: **101–103 strings missing** in every non-English language. TUD: **336 missing** per language, plus 124 identical to English. Missing strings fall back to English |
| D-12 | Localisation | Hardcoded English `Text('…')`: 11 in KUT, 6 in TUD (never translated) |
| D-13 | Story vs code | The tutorial appears on the next launch/OTP login, not right after signup (the story says "first time") |

## 3. Mobilewright fit with these Flutter apps

| Capability | Status | Impact |
|---|---|---|
| Android emulator, debug APK | ✅ Works | All KUT flows run today |
| iOS simulator | ⛔ Blocked | iOS build fails (`aosl.framework` duplicated by Agora SwiftPM + CocoaPods). Needs a dev fix or Flutter 3.44.8 via fvm |
| TUD app | ⛔ Blocked | No APK yet. Needs a `dev` debug build |
| Find by visible text / label | ✅ | Works, but text changes per language |
| **Stable IDs** (`getByTestId`) | ❌ Not available | Flutter `Key`s don't reach the accessibility tree. Only `Semantics(identifier: …)` does, and the apps have none. Adding them changes app code, so it **needs your approval** |
| Unlabelled icons/checkboxes | ⚠ Coordinate taps | Isolated in page objects (`tapRowEnd`, `SideMenuPage.open`), never in tests |
| Hidden validation errors | ⚠ | Tests assert "stayed on the screen" instead of the message until D-02 is fixed |
| System dialogs (permissions, location) | ✅ | Pre-granted via adb in global setup |
| Two-app / two-user flows | ⛔ Blocked | One-account rule (see §6) |
| Screenshots, video, view tree on failure | ✅ | Playwright-Test reporter |

**Plan for stable locators without changing the app:** locate by **translation key**, not by English text.
`t('getOtp')` reads the active language's `.arb` file and returns the right string. The same script then works in all 7 languages and survives copy changes. Coordinates are used only where no accessible node exists. Each such case is listed in a "testability requests" doc for the devs (suggested `Semantics(identifier:)` per control). We can switch to IDs once you approve adding them.

## 4. Modules and proposed coverage

Counts are **planned scenarios** (positive / negative / edge), not executed results. "Blocked" means not runnable under the current rules or builds.

| Module (epic) | Stories | Planned | Automatable now | Blocked, and why |
|---|---|---|---|---|
| E1 Language, login, OTP, signup, Aabaa number, tutorial | US-1.1–1.6 | 34 | 22 | 12: signup/new-number cases need extra users (existing scripts parked) |
| E2 Create Kutcom | US-2.1–2.9 | 30 | 24 (up to the final step) | 6: a real create uses a free slot (needs your OK each time). Paid slot needs Razorpay test mode |
| E3 Join Kutcom | US-3.1–3.3 | 33 | 12 | 21: invitations need a second user. Real join uses a slot (behind a flag) |
| E4 Tuds tab, add Tud, search, ComTuds, TudBook | US-4.1–4.6 | 30 | 22 | 8: RecoTud flows need another user |
| E5 Pings | US-5.1–5.6 | 22 | 4 (UI only) | 18: need a Tud account on the TUD app |
| E6 Live service | US-6.1–6.3 | 10 | 0 | 10: Tud app + live entry |
| E7 House management | US-7.1 | 10 | 7 | 3: member invites |
| E8 Kutcom kebab menu | Epic 8 | 15 | 12 | 3 |
| E9 Reviews | US-9.1–9.2 | 12 | 6 | 6: need a Tud to review |
| E10 Hamburger, profile, slots, language, logout, delete | US-10.1–10.7 | 24 | 20 | 4: delete account is destructive, manual only |
| E11 MyFoF | Epic 11 | 8 | 2 | 6: needs friends |
| E12 AabChat | Epic 12 | 12 | 4 | 8: needs other users |
| E13 Gate (mock data) | Epic 13 | 12 | 12 | 0 |
| **L10n: multilingual** | cross-cutting | 12 scenarios × 7 languages | 10 × 7 | 2: notifications need a second actor |
| **API (aabaa-core)** | per screen used | ~40 | ~30 read-only + safe writes | write endpoints that create data for others |
| **DB (PostgreSQL)** | per flow | ~15 | 0 until read-only access is granted | needs read-only credentials |
| TUD app | none written | TBD | 0 | needs a build and user stories (or approval to derive them from code) |

Totals: **~320 planned, ~180 automatable now, the rest documented as Blocked** with the reason.

### Multilingual scenarios (parameterised over en, hi, te, ta, kn, ml, bn)
1. Select a language on first launch → all onboarding screens in that language (keys resolved from `.arb`)
2. Switch language later (hamburger → language), with Home, tabs, menu, Tuds screens
3. Persistence after app restart
4. Persistence after logout → login (same account)
5. Validation/error/success messages in the chosen language (where exposed to automation, see D-02)
6. Backend messages translated (`Accept-Language` → `messages_*.properties`), checked via API and on screen
7. Multilingual input: profile/Kutcom/house names in Telugu, Hindi, Tamil… stored and read back unchanged (UI, API, DB)
8. Unicode/emoji/special characters round-trip
9. Layout: no clipped/overflowing text on key screens (screenshot per language plus text-bounds check)
10. Missing-translation scan: static (`.arb` diff, D-11) and on-screen (English text visible while in another language)
11. Date/number/currency formatting per locale (₹250, dates on Kutcom preview)
12. Switching language doesn't change user data, the session or navigation

Language-wise report: one Playwright project per language (`android-en`, `android-hi`, …), so the HTML report and Excel group results by language.

## 5. Framework structure

The current project (`/Users/rakesh/mobile-tests`) becomes the independent automation repo. The proposed name is `aabaa-mobile-automation-tests`. It is adapted from your structure to how Mobilewright/Playwright-Test works:

```
aabaa-mobile-automation-tests/
├── apps/                      # APKs/.app (gitignored)
├── config/                    # env.ts, devices, languages.ts
├── docs/
│   ├── test-plan.md           # this file
│   ├── testability-requests.md# Semantics IDs we'd like the devs to add
│   └── Aabaa-QA-Test-Management.xlsx   # generated, see §7
├── test-cases/                # SOURCE OF TRUTH: one YAML per module (ID, story, steps, expected, priority…)
├── test-data/                 # account (from .env), contacts, house numbers, multilingual names, l10n expectations
├── src/
│   ├── pages/kut/  pages/tud/ # page objects (only place with locators/coordinates)
│   ├── flows/                 # reusable journeys (ensureLoggedIn, openJoinFlow…)
│   ├── fixtures/              # test fixtures (session, pages, language, api client)
│   ├── l10n/                  # t(key, lang) reading the apps' .arb files
│   ├── api/                   # typed aabaa-core client (Playwright request)
│   └── db/                    # read-only pg queries
├── tests/
│   ├── kut/<epic>/…           # UI functional/E2E
│   ├── tud/…
│   ├── multilingual/          # parameterised by language project
│   ├── api/                   # aabaa-core API tests
│   ├── db/                    # read-only DB checks
│   └── regression/            # @regression-tagged smoke set
├── scripts/                   # emulator, install, excel:build, excel:update
├── reports/                   # html, json, junit, screenshots (gitignored)
└── mobilewright.config.ts
```

**Tools:** Mobilewright for mobile UI. **Playwright `request` (TypeScript) for API tests instead of REST Assured**, so there's one language, one runner and one report, and API and UI tests can share data. `pg` (node-postgres) for read-only DB checks. `exceljs` for the workbook. Allure is optional later; the built-in HTML + JSON reporters cover reporting now.

## 6. Session and state strategy (no repeated login)

- **`ensureLoggedIn` setup** runs once per run. It launches the app without clearing data, and if Home is showing it reuses the session. It does the language → OTP login with `TEST_USER_PHONE` only when the session is gone.
- **Per test:** relaunch the app (keeping data) → Home, then navigate to the scenario's start screen. That's about 25s instead of about 90s for a login, and every test still starts from known preconditions.
- **`freshApp` (clear data)** only in login/onboarding/language-first-launch tests. These are tagged `@login` and run last, ending logged in again.
- **One account everywhere.** Anything needing a second user/Tud is marked **Blocked**, not faked. Actions that use the account's limited resources (Kutcom slots, house numbers) run only behind an explicit flag you turn on.
- **No data cleanup by deleting DB rows.** Tests use unique `QA…` values and read-only DB checks.

## 7. Excel workbook (generated, never hand-edited for status)

`Aabaa-QA-Test-Management.xlsx` with the 10 sheets you listed. Test cases live in `test-cases/*.yaml`, so each case exists once. Scripts reference cases by ID (`test('TC-3.1.07 …')`).
- `npm run excel:build` turns YAML into the User Stories, Test Cases, Multilingual, API, DB, Test Data and Traceability sheets. Status starts as **Not Run**.
- `npm run excel:update` runs after every test run. It reads the JSON report and writes Actual Result, Status (Passed/Failed/Skipped; Blocked comes from the YAML), date, duration, screenshot path and defect link. It also appends a row to Execution History and refreshes the Dashboard.
- A case is **Passed only if its test ran and passed in that run**. Cases with no script stay Not Run or Blocked.

## 8. Commands (planned)

```
npm run test                        # whole suite (android, English)
npm run test:module -- kut/epic-3   # one module
npx mobilewright test -g "TC-3.1.07"  # one test case
npm run test:regression             # @regression set
npm run test:l10n                   # multilingual, all 7 languages
npm run test:l10n -- --project=android-te   # one language
npm run report                      # HTML report
npm run excel:update                # push results to the workbook

# iOS (needs a simulator build at apps/Runner.app)
npm run test:ios                    # whole suite on the iOS simulator
npm run test:ios:smoke              # smoke only
npm run test:ios:l10n               # multilingual on iOS (ios-en … ios-bn)
npx mobilewright test --project=ios -g "TC-1.1.01"   # one case on iOS
```

### iOS device setup (src/support/ios-device.ts, via `xcrun simctl`)

| Need | Android (adb) | iOS (simctl) |
|---|---|---|
| Permissions | `pm grant` (notifications, location, contacts, camera, images) | `privacy grant` location, location-always, contacts, photos |
| Notifications prompt | pre-granted | can't be pre-granted: fixtures tap "Allow" after a fresh launch |
| GPS (Hyderabad / Leh) | `emu geo fix` | `location set` |
| Dummy contacts | contacts provider insert | vCards via `addmedia` (deduped by name) |
| Avatar image | `adb push` + media scan | `addmedia` (once, marker file) |
| Clear app data | `clearAppData` | `clearAppData`, else uninstall + reinstall; keychain reset |

Platform is chosen from the project name (`android*` / `ios*`) in `src/support/device.ts`.
Not yet verified on iOS (no build): the iOS photo-picker tap, and tap positions for unlabelled icons
(☰, search, kebab), which are measured on the 1080-px Android screen.

## 9. Implementation phases

1. **Restructure** the repo as in §5. Add the session fixture (§6). Move existing scripts and remove per-test login.
2. **Test cases as YAML** for E1–E3 (from the existing work) plus the multilingual set. Generate the Excel workbook. Get your review.
3. **l10n helper** `t(key)` from `.arb`. Static missing-translation report (D-11/D-12).
4. **Automate** E1 (login-only parts), E3.1, E10 (language/profile/slots), the multilingual scenarios, then E4, E7, E8, E13.
5. **API tests** for the endpoints those screens call (read-only first).
6. **DB checks** once read-only credentials are provided.
7. Run, report, update Excel, and file defects. Then TUD app and iOS once builds exist.

## 10. Decisions needed from you

1. **Approve this plan** (or tell me what to change).
2. **Repo:** rename/convert `/Users/rakesh/mobile-tests` to `aabaa-mobile-automation-tests` (recommended), or create a new folder and move things over?
3. **Stable IDs:** OK to send the devs a list of `Semantics(identifier:)` additions? (No app code is changed by me.)
4. **DB access:** a read-only PostgreSQL user for dev? I won't use the credentials in `application-dev.yml` without your say-so.
5. **API tool:** Playwright `request` (TypeScript, same repo/report, recommended) instead of REST Assured (Java)?
6. **TUD app:** a dev debug APK, and should I write TUD test cases from the code since there are no TUD user stories?
7. **Slot-using actions:** the test account has 2 free Kutcom slots left, and a vacated slot can't be refilled for free for 180 days. May the real "join Kutcom" (TC-3.1.03) run once?
