# Satang mobile app

The Satang mobile app is built with Expo, React Native, and Expo Router. Its UI layer uses Gluestack, Maestro is used for end-to-end testing, and SQLite is the local source of truth for offline-first data.

The app uses a local SQLite source of truth and runs sync in the background. The home and other route screens remain starter screens.

## Get started

```bash
npm install
cp .env.example .env.local
npm start
```

Set `EXPO_PUBLIC_BASE_API_URL` and `EXPO_PUBLIC_ENVIRONMENT` (`local`, `staging`,
or `prod`) in `.env.local`. `EXPO_PUBLIC_SYNC_THROTTLE_SECONDS` controls the
maximum frequency of local-change syncs and defaults to 10 seconds. Expo embeds
public environment variables in the app, so do not put credentials in them.
Reload the app after changing the values.

Use the Expo development build or a simulator/device to run the app. For projects using native modules not included in Expo Go, create and run a development build.

To browse the on-device SQLite database, set `EXPO_PUBLIC_ENVIRONMENT=local`,
run `npm start`, press `Shift+M` in the terminal, and choose
`expo-drizzle-studio-plugin`. Web is not supported.

Useful checks:

```bash
npm run lint
npx tsc --noEmit
npm test -- --runInBand
```

## Project structure

```text
.
├── .maestro/
│   ├── config.yaml
│   └── flows/                   # E2E flows grouped by user journey
├── assets/
│   └── images/                  # App icon and splash assets
└── src/
    ├── app/                     # Expo Router routes and layouts; keep screens thin
    │   ├── (tabs)/              # Home, Dashboard, Budget, and More tab routes
    │   └── _layout.tsx          # Root stack for add, wallet, and category screens
    ├── components/
    │   └── ui/                  # Shared Gluestack components/adapters
    ├── features/
    │   └── sync/                 # Local records, outbox, API, and coordinator
    ├── db/                       # SQLite connection and schema migration
    └── shared/                  # Cross-feature types, utilities, and theme tokens
        ├── config/              # Backend environment and account scope
        └── theme/
            └── tokens.ts        # Shared colors, spacing, typography, and shape tokens
```

### Boundaries

- Keep route files in `src/app/` focused on navigation and composing feature screens. Put non-route code elsewhere.
- Use the `@/` alias for imports from `src/` (for example, `@/shared/theme/tokens`) instead of relative paths.
- Organize UI and data access by domain under `src/features/`. Each feature owns its UI, domain rules, and repository boundary.
- Read app data from SQLite so screens work offline and display local changes immediately. Treat the backend as the synchronization target, not the screen's direct data source.
- Write user changes and their outbox records in one SQLite transaction. Sync asynchronously, retry safely, and make server writes idempotent.
- Track remote cursors/versions and define delete and conflict behavior per domain. Do not assume last-write-wins is appropriate for financial records.
- Background execution is best-effort on mobile. Also attempt sync on app launch/resume and when connectivity returns.
- Keep API DTOs at the remote-data boundary and map them to domain/database models.
- Keep Maestro flows in `.maestro/flows/`, organized around user journeys such as creating a transaction offline and syncing it after reconnecting.
- Use absolute imports. Import project modules with the `@/` alias or another configured absolute alias instead of relative paths.

### Navigation

The root layout is an Expo Router `Stack`. Home, Dashboard, Budget, and More
live in the `(tabs)` route group and are the only tab destinations. The Add
Transaction button in the custom tab bar pushes `/add` onto the root stack.
Wallet and category management routes are nested root-stack screens. Their list
and form views are separate routes, so swiping back from an edit form returns to
the corresponding list before a second back action returns to More. Stack
destinations support the platform back action and the iOS edge swipe-back
gesture, while the four primary sections remain tabs.

### Redux state management

The app-wide Redux store is provided from `src/app/_layout.tsx`. Import typed hooks from `@/store/hooks` (`useAppDispatch`, `useAppSelector`, and `useAppStore`) and register feature slice reducers in `src/store/index.ts` as app state is introduced.

### Forms

The app uses React Hook Form for form state, controlled field updates, and
validation. Shared form primitives live in `src/shared/components/Form/`:

- `Form` accepts a typed `UseFormReturn` and wraps fields in `FormProvider`.
  It validates with `handleSubmit` before calling `onSubmit`.
- `FormField`, `FormTextInput`, and `FormSegmentedControl` provide the shared
  layout and design-token styling.
- React Native inputs are connected with `Controller` so `onChangeText`,
  `onBlur`, and the current value remain synchronized with React Hook Form.
- Keep domain-specific fields and submission mapping in a feature component,
  such as `ManagedEntityForm`. Keep persistence and route orchestration in the
  feature screen.

When adding another form, define a typed value object and create the form with
`useForm<TValues>`. Pass that instance to `Form`, compose shared fields beneath
it, and use `Controller` for each controlled control. Add validation rules near
the field. Use `onInvalid` for presentation-specific validation feedback and
keep asynchronous save handling in the feature screen.

Prefer `defaultValues` over mirroring the same values into component state.
The transaction form can reuse this structure while retaining its own value
type, validation rules, fields, and persistence behavior.

## Localization

The app uses i18next and react-i18next for translations. English is the default language; English and Thai strings are stored in `src/shared/locales/en.json` and `src/shared/locales/th.json`.

When adding or changing UI text, add the same translation key to both locale JSON files and use `useTranslation()` with that key in the screen or component. The page title keys are grouped under `pageTitles` (for example, `t("pageTitles.home")`). Register additional locale files in `src/shared/i18n.ts`. Language switching is not exposed in the UI yet.

## Background sync

The app starts one sync when it opens. Successful wallet, category, and
transaction changes request another sync. Continuous local edits are coalesced
so sync starts no more often than `EXPO_PUBLIC_SYNC_THROTTLE_SECONDS`; changes
made during an active sync produce one follow-up when the throttle permits.
Failed syncs retain pending work and retry with capped exponential backoff.
Remote records applied by a sync do not create additional local-change triggers.

Local SAM uses the backend's `local-user` identity. On a physical device, set
the API URL to the development machine's reachable address. Staging and
production require an HTTPS API base URL and an authenticated app session before
background sync can start. Local records, outbox, server shadow, and pull cursor
are isolated by environment and account. The server remains responsible for
token verification.

SQLite is the source of truth. All native database transactions are serialized
through one shared write queue so local edits cannot overlap sync-page writes.
Local edits are validated against the sync API rules before any outbox entry is
committed, preventing invalid records from repeatedly blocking valid uploads.
Local edits and outbox
operations are committed together; sync response pages, acknowledgements,
server shadow changes, and cursors are applied transactionally. A rejected
operation stays on-device for correction. Sync drains sendable outbox operations
in batches, completing each pull sequence before uploading the next batch.
Each sync request has a 30-second deadline, including its response body.
Uploaded records are rejected if their encoded sync record exceeds 16 KiB.
Wallets, categories, and transactions
use scoped typed tables; the outbox and server shadow retain JSON snapshots.
Transaction date and wallet indexes support local queries. Wallet balances are
not stored or calculated by the app. The backend resolves edits using
client timestamps, so device clock skew can cause a newer real-world edit to
lose. Token renewal, legacy data migration, and OS-level sync while the app is
terminated are not included. Test iOS and Android using two devices and offline
edits before relying on the flow. Ensure the backend sync dataset is fresh
before rollout; the sync layer does not migrate or delete legacy data.

The web build displays an availability placeholder and uses a platform-specific
entry point, so it does not bundle Expo SQLite or initialize background sync.
Native platforms continue to use Expo's exclusive SQLite transactions.

## Unit tests

- Keep unit tests co-located with the code they test. For example, a `Button` implementation and test belong in the same folder:

```text
components/ui/button/
├── index.tsx
└── index.test.tsx
```

- Name test files with the `.test.tsx` suffix for React components and `.test.ts` when testing TypeScript modules.
- Test public behavior and observable side effects rather than implementation details. Include focused cases for rendering, user interactions, accessibility, and important state or provider behavior.
- Mock only external boundaries or native dependencies that cannot run in Jest. Keep mocks small and use real component behavior whenever practical.
- Add a unit test with each new component or when fixing a behavior that can regress. Run `npm test -- --runInBand` before submitting changes.

## UI and assets

Use Gluestack for shared UI primitives and compose feature-specific components from them. Shared design tokens live in `src/shared/theme/tokens.ts`; use them for consistent colors, spacing, typography, and component styling. The app loads Montserrat for headings and Roboto for body text at startup. The icon and splash image files currently referenced by `app.json` are retained so the native app configuration continues to work; replace them with Satang-branded assets when ready.

## Backend

The mobile app syncs with the Satang API. Backend domain behavior and data models live in the sibling `satang` repository's `app/` directory; mobile API DTOs should remain separate from those backend implementation types.
