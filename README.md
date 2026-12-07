# mobile-tests

UI automation for an Android APK on the emulator, using [Mobilewright](https://mobilewright.dev/docs/).

## Structure

```
mobile-tests/
├── apps/                    # put your APK here (git-ignored)
├── config/env.ts            # reads .env, auto-detects package name from the APK
├── scripts/
│   ├── start-emulator.sh    # boots the AVD and waits for it (no-op if already running)
│   ├── install-apk.sh       # manual adb install
│   └── apk-info.sh          # prints package name / launch activity of an APK
├── tests/
│   ├── fixtures/index.ts    # custom `test` with page objects as fixtures
│   ├── pages/               # page objects (one class per screen)
│   ├── smoke/               # app-agnostic launch checks
│   └── e2e/                 # user flows (login, etc.)
├── mobilewright.config.ts
└── .env.example
```

## First run

```bash
cp .env.example .env
cp /path/to/your-app.apk apps/app.apk
npm run apk:info       # check the package name was read correctly
npm run test:smoke     # boots the emulator, installs the APK, runs the smoke tests
npm run report         # open the HTML report
```

## Writing tests

1. `npm run inspect`, then click elements in your app to copy their locators.
   Or use `npm run codegen` to record a flow as code.
2. Put the locators in a page object in `tests/pages/` and register it in `tests/fixtures/index.ts`.
3. Write tests in `tests/e2e/` that import `test` and `expect` from `../fixtures`.

Locator preference: `getByTestId('resource_id')` (the part after `:id/`) > `getByText` / `getByLabel` > `getByRole`.

## Commands

| Command | What it does |
|---|---|
| `npm run emulator` | Boot the emulator (`ANDROID_AVD` in .env) |
| `npm test` | Boot the emulator and run every test |
| `npm run test:smoke` / `test:e2e` | Run one folder |
| `npx mobilewright test tests/e2e/login.test.ts` | Run a single file |
| `npm run report` | Open the last HTML report |
| `npm run devices` / `doctor` | List devices / check the environment |
| `npm run typecheck` | Type-check the TS |
