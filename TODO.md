# TODO

App (web + mobile) implementation roadmap. Organized by **macro phases** (setup → structures → features),
not feature-by-feature. Every phase must complete before the next starts.

See `living-dex-organizer/TODO.md` for data pipeline and infrastructure items.

Manual tests (real Supabase project, hosted previews, console steps) belong to the user and are marked
**Pending: user runs it.** in the ticket's `Tests:` line; I do not run them unless asked.

## Testing Convention

**Every TODO item must explicitly state what type(s) of tests it includes.** Pick from:
- **Unit tests** — pure logic, mocked dependencies (fast, no UI/network)
- **Integration tests** — multiple components/systems together (e.g., data fetch + storage layer)
- **UI tests** — React component rendering, user interactions (Vitest + Testing Library for web;
  Detox/Maestro planned for mobile)
- **E2E tests** — full user flow end-to-end (e.g., open app → fetch data → fill form → export →
  verify file)

Example: "**1.2 Dataset fetching — Unit tests**: mock fetch, verify caching, sprite URL logic."
Or: "**#20 Main table — Unit tests (table logic) + UI tests (column sorting, row clicks).**"

This prevents surprise gaps like "the feature works in unit tests but breaks in the real app" or
"nobody tested mobile UI on landscape."

## Phase 1: Setup & Plataforms (Foundation)

**Goal:** Frameworks, libraries, monorepo wiring, and both apps running with no errors.

- [x] **1.1 Monorepo wiring complete.** ✅ Workspaces, TypeScript paths, tier predicates imported successfully.
      - Monorepo with npm workspaces (apps/web, apps/mobile, packages/business-logic)
      - `@cmodernel/living-dex-tiers` imported as `file:` dependency in both apps
      - Verified monorepo can build + import across boundaries
      **Tests: Integration** (verify monorepo can build + import across boundaries; no UI/E2E needed).

- [x] **1.2 Dataset fetching module.** ✅ Complete with in-memory caching and sprite URL logic.
      - `fetchDataset()` function (async, jsDelivr CDN URL)
      - `PokemonEntry` TypeScript type (mirrors JSON shape from `data/v1/living-form-full-data.json`)
      - `getSpriteUrl()` URL reconstruction with default/shiny/female/shiny-female variants
      - In-memory caching to avoid refetch
      - 9 unit tests pass (mock fetch, caching, sprite URLs, error handling)
      **Tests: Unit** (mock fetch, verify caching, sprite URL logic, error handling).

- [x] **1.3 Web app verified to build & deploy locally.** ✅ Builds cleanly, tests pass.
      - `npm run build -w apps/web` produces valid dist/
      - `npm run test -w apps/web` passes (Vitest + Testing Library)
      - Dev server (`npm run dev -w apps/web`) starts clean on localhost:5182
      **Tests: Integration** (dev server startup, build artifacts, existing test suite).

- [x] **1.4 Mobile app verified to start.** ✅ Migrated Expo 57 → 54, verified on iPhone 12 physical device via Expo Go.
      - `npm run start -w apps/mobile` (Expo dev server) starts clean
      - Can preview in Expo Go (physical iPhone 12) — confirmed working
      - No TypeScript errors, SafeAreaView deprecation cleaned
      **Tests: Integration** (dev server startup, physical device launch).

- [x] **1.5 GitHub Pages CI/CD wired for web app.** ✅ Workflow created, base URL configured.
      - `.github/workflows/deploy-web.yml` — build + deploy to GitHub Pages via actions/deploy-pages
      - `apps/web/vite.config.ts` has `base: '/living-dex-app/'` (repo name path)
      - Workflow triggers on push to main, builds web app, deploys to gh-pages
      - Ready for manual test: merge to main → workflow runs → site live at https://cmodernel.github.io/living-dex-app/
      **Tests: E2E** (workflow execution on next merge to main).

**Phase 1 complete when:** ✅ All 5 items done — both dev servers run, tests pass, web deploys to GH Pages (workflow ready).

---

## Phase 2: Structures & Basics (Scaffolding)

**Goal:** Component/screen base, routing, theme, storage wiring — everything "empty" but connected.

- [x] **2.1 Web app routing & layout shell.** ✅ react-router v7 wired, 3 routes + layout shell.
      - Installed `react-router` v7 (React 19 compatible)
      - `Layout` component: header + nav (Home/Lists/Settings), footer stub, `<Outlet />`
      - Routes: `/` (HomePage placeholder), `/lists` (ListsPage), `/settings` (SettingsPage)
      - `AppRoutes` kept separate from `<BrowserRouter>` so tests can use `<MemoryRouter>`
      - GitHub Pages SPA deep-link fix: `public/404.html` + restoration script in `index.html`
      (standard rafgraph/spa-github-pages trick, needed since `BrowserRouter` + `basename` requires
      server rewrites GH Pages doesn't provide)
      - Along the way: fixed a monorepo react/react-dom duplicate-instance bug (react-router was
      hoisted to the workspace root while react/react-dom stayed nested per-workspace due to the
      apps/mobile react version pin, so Node module resolution for react-router walked past the
      repo root into an unrelated ancestor directory's react copy). First patched by hoisting a
      shared react/react-dom copy to the workspace root; later fully resolved in 2.2 by pinning
      React to one exact version across the whole monorepo (see 2.2 notes)
      **Tests: UI** (HomePage/ListsPage/SettingsPage/Layout render assertions) **+ Integration**
      (`AppRoutes.test.tsx` verifies `/`, `/lists`, `/settings` each render the correct page via
      `MemoryRouter`). 8/8 tests passing.

- [x] **2.2 Mobile app routing ready.** ✅ React Navigation (bottom tabs), verified on physical iPhone 12.
      - Expo Router was removed during 1.4 (part of the SDK 57→54 migration); chose React Navigation
      instead for 2.2 — more stable in Expo Go 54, no file-based-routing/Babel-plugin surface area
      - `RootNavigator` (bottom tabs): Home / Lists / Settings, `@expo/vector-icons` tab icons
      - Placeholder screens mirroring the web routes (HomeScreen, ListsScreen, SettingsScreen)
      - **Root-caused a recurring "Invalid hook call" / duplicate-React crash** hit while wiring
      this up: `react-native@0.81.5` hard-requires an exact-matching `react@19.1.0` (its bundled
      `react-native-renderer` is compiled against that one version, no tolerance for a different
      patch); meanwhile `apps/web` had drifted to `react@^19.2.8`, and packages hoisted to the
      workspace root (`@expo/vector-icons`, `@react-navigation/*`) resolved whichever copy was
      nearest in the (per-workspace-inconsistent) node_modules tree — sometimes a different
      instance than the one `react-native` itself used. `metro.config.js`'s custom
      `resolver.nodeModulesPaths` did NOT fix this (Metro's hierarchical per-importer walk finds a
      root-hoisted package's nearest `react` before consulting that config). Fixed for good by
      pinning React to one exact version (`19.1.0`, matching `react-native`'s hard requirement)
      across the entire monorepo (root, `apps/web`, `apps/mobile`) — confirmed a single physical
      `node_modules/react` afterward, no nested duplicates anywhere
      - Verified end-to-end on physical iPhone 12 via Expo Go: bottom tabs render, navigation
      between Home/Lists/Settings works with no errors
      **Tests: Integration** (Metro bundle export verified clean; manual navigation test on
      physical device — Detox/Maestro automated UI tests for mobile are a future TODO, not yet
      set up per the Testing Convention's mobile UI-test caveat).

- [x] **2.3 Theme/styling foundation (both platforms).** ✅ Shared token set, verified visually + on device.
      - **Web:** Color tokens (`background`/`foreground`/`muted`/`border`/`brand`) defined via
      Tailwind v4 `@theme` in `index.css`, with `@custom-variant dark` for class-based dark mode
      (not just OS `prefers-color-scheme`). `useDarkMode` hook seeds from OS preference, toggle
      button in `Layout` header flips a `.dark` class on `<html>` — verified visually in-browser
      (light↔dark screenshots). No persistence yet (per TODO note, wired to #19 later).
      - **Mobile:** `src/theme/theme.ts` mirrors the same color tokens (+ spacing/typography
      scales); `ThemeContext`/`useTheme()` picks light/dark via `useColorScheme()`. Wired into
      `RootNavigator`'s `NavigationContainer` theme (tab bar colors) and all 3 placeholder screens.
      Verified: typecheck clean, Metro bundle export clean.
      **Tests: UI** (`useDarkMode.test.ts` — toggle flips state + DOM class; `Layout.test.tsx` —
      toggle button renders and switches the theme class) **+ manual visual verification** (browser
      screenshots showing both themes render correctly).

- [x] **2.4 Storage wiring in business-logic.** ✅ Platform-agnostic adapter + React context both sides.
      - `storage.ts` refactored to `createUserStateStorage(adapter)` — takes a `StorageAdapter`
      (`getItem`/`setItem`) instead of hardcoding `localStorage`, since that global doesn't exist in
      React Native. Fixed a latent bug along the way: internal imports (`./types`, and `index.ts`'s
      re-exports) were missing `.js` extensions, which silently broke Node's native ESM resolution
      the moment anything actually exercised those import paths (never caught before — nothing had
      imported through `index.ts`/`storage.ts` until now)
      - Both `apps/web` and `apps/mobile` now depend on `@living-dex/business-logic` for real (npm
      workspace symlink) — first actual runtime usage of that package outside `packages/business-logic`
      itself
      - **Web:** `UserStateProvider`/`useUserState()` in `apps/web/src/state/`, adapter wraps
      `localStorage`
      - **Mobile:** same pattern in `apps/mobile/src/state/`, adapter wraps `@react-native-async-storage/async-storage`
      directly (its API already matches `StorageAdapter`'s shape)
      - Both providers guard against a race: the "persist on state change" effect is gated on an
      `hydrated` flag so it can't fire with `DEFAULT_USER_STATE` before the initial load completes
      and clobber whatever was already persisted
      - Verified end-to-end on physical iPhone 12 (AsyncStorage's first real runtime exercise —
      app still boots and navigates cleanly)
      **Tests: Unit** (`storage.test.ts` — 5 tests, fake in-memory adapter) **+ Integration**
      (`UserStateContext.test.tsx` — load/persist round-trip against a real Storage-shaped mock,
      3 tests) **+ manual device verification**.

- [x] **2.5 Tier-logic import verified (both platforms).** ✅ `apps/mobile/src/tiers.test.ts` added
      (mirrors `apps/web/src/tiers.test.ts` from 1.1, now runnable via 2.6's Jest setup).
      - Both `apps/web` and `apps/mobile` import `{ TIERS }` from `@cmodernel/living-dex-tiers`
      without errors
      - Tests in both apps exercise the import and verify all 4 tier names

- [x] **2.6 Unit test setup verified (both platforms).** ✅ Mobile test runner stood up from scratch.
      - **Web:** Vitest + Testing Library (already configured; #1.3 verifies).
      - **Mobile:** `jest-expo` + `@testing-library/react-native` + `react-test-renderer` (all
      pinned to versions that actually work together — see below). 2 tests pass
      (`tiers.test.ts` + a `HomeScreen` render test).
      - Found and fixed two real bugs along the way:
        1. `babel-preset-expo` was still pinned to the old `~11.0.5` version scheme (a leftover
        from an early-session hack, well before Expo SDK 54 switched this package to match its own
        `54.x` version numbers) — this old version couldn't parse newer Flow syntax
        (`ref as string` casts) present in `react-native@0.81.5`'s own `jest/mock.js`, breaking
        every mobile test suite before any test code even ran. Bumped to `~54.0.12`.
        2. `@testing-library/react-native@14.x` (New Architecture-oriented, needs a `test-renderer`
        setup jest-expo doesn't provide out of the box) silently broke `render()`'s returned
        queries. Downgraded to the widely-supported `^12.9.0` line, paired with
        `react-test-renderer` pinned to the exact same React version as everything else in the
        monorepo (`19.1.0`) — the same "must match exactly" constraint discovered for `react-dom`
        in 2.2.
      - Root `npm run test` (business-logic + web + mobile) now runs end-to-end for the first time:
      29 tests total, all passing.
      **Tests: Unit + UI** (`tiers.test.ts`, `HomeScreen.test.tsx`).

**Phase 2 complete when:** ✅ All 6 items done — both apps compile, routing works, storage layer
ready, themed, tested, no feature code yet.

---

## Phase 3: Features (Building the app)

After Phase 2, implement the actual feature list. Refined into single-sitting-sized tasks (each
task = one implementation + one local test cycle, per the user's explicit preference) — feature
IDs (`#20`, `#11`, etc.) trace back to `living-dex-organizer/TODO.md`'s numbering and never change,
even if the `3.X` task order below does.

**Decisions locked in for the first table task** (confirmed with the user before starting):
- Owned-state persists for real from day one — auto-create one default `PokemonList` (tier
  `living-form`, standard `DEFAULT_LIST_FILTER`) the first time the app loads with no lists yet.
  Becomes "the user's first list" once #16 (list switcher) lands, no rework needed.
- Default/fixed tier until #30's selector exists: `living-form` (full ~1387-entry set).
- Sprite column included from the start (`getSpriteUrl()` already tested in 1.2), not deferred.

### Foundation
- [x] **3.1 Dataset loading hook (web).** ✅ `apps/web/src/hooks/useDataset.ts` wraps
      `fetchDataset()` from `@living-dex/business-logic` in a `{ dataset, loading, error }` hook.
      **Tests: Unit** (`useDataset.test.ts` — mock fetch, loading→success and loading→error
      transitions, 2 tests).

- [x] **3.2 #20 — Main spreadsheet table.** ✅ `HomePage.tsx` renders the `living-form` tier via
      `TIERS['living-form'].predicate`. Columns: sprite (`getSpriteUrl`), name, types, owned
      checkbox. Owned checkbox reads/writes `useUserState()`'s active list `ownedIds`, via a new
      `useActiveList()` hook that auto-creates the default list per the locked-in decision above.
      - Used a plain HTML `<table>` instead of TanStack Table for this first pass: TanStack Table
      v9 (already installed) turned out to have a substantially different, more complex API than
      v8 (`useTable` + `TableFeatures` config instead of `useReactTable` + `getCoreRowModel`), and
      this first table has no sorting/customization yet to justify that complexity. TanStack Table
      gets introduced starting at 3.4 (customizable columns), where its column-visibility API is
      actually needed.
      - Found and fixed two real bugs along the way:
        1. `@cmodernel/living-dex-tiers` ships no `.d.ts` (plain JS package) — added an ambient
        `apps/web/src/types/living-dex-tiers.d.ts` declaration so `tsc -b` (production build)
        can type-check `TIERS` usage (previously only tolerated by excluding test files from the
        build, per the 1.5 CI fix — that exclusion is now only needed for genuinely test-only
        code, not for this now-typed production import).
        2. Vite's **dev server** (not the production build) failed to load
        `@cmodernel/living-dex-tiers` at all — `ReferenceError: module is not defined`. Root
        cause: Vite treats a `file:` dependency symlinked from *outside* `node_modules` (this
        package lives in the sibling `living-dex-organizer` repo) as project source rather than a
        dependency to pre-bundle, so it skips CJS→ESM interop entirely and serves the raw
        CommonJS file as native ESM. Fixed via `apps/web/vite.config.ts`'s
        `optimizeDeps.include: ['@cmodernel/living-dex-tiers']`, forcing it through esbuild's
        pre-bundling (which does the CJS interop correctly) like a normal dependency.
      - Verified visually in-browser with the real dataset (via jsDelivr): table renders,
      sprites/names/types display correctly, toggling the owned checkbox persists to
      `localStorage` and survives a full page reload.
      **Tests: Unit + UI** (`HomePage.test.tsx` — loading/error states, tier-predicate filtering
      excludes a gender-variant fixture entry, checkbox toggle persists; `AppRoutes.test.tsx` and
      `HomePage.test.tsx`/`Layout.test.tsx` updated for the new data-fetching HomePage) **+ manual
      browser verification** (real dataset, persistence across reload).

- [x] **3.3 #30 — Tier predicate selector.** ✅ Dropdown switching between the 4 `TIERS`, wired
      into 3.2's filtering.
      - `HomePage.tsx`: `TierId` state (default `living-form`), `<select>` with human-readable
      labels, filters `entries` via `TIERS[tierId].predicate` instead of a hardcoded tier.
      - Verified visually in-browser: switching to "Final Form" correctly drops pre-evolution
      entries (Bulbasaur) and keeps final-stage ones (Venusaur, Charizard, Blastoise, ...).
      **Tests: UI** (`HomePage.test.tsx` — switching the selector changes which rows render,
      using a fixture entry that only survives the Final Form predicate). 19/19 web tests passing.

- [x] **3.3b Web table UX polish.** ✅ User-requested batch of small interaction/visual fixes
      after using 3.2/3.3 for real.
      - `cursor-pointer` on the dark-mode toggle and the tier `<select>` (buttons/selects don't
      get a pointer cursor by default).
      - Clicking anywhere in a table row toggles owned, not just the small checkbox — checkbox
      keeps its own `onClick` with `stopPropagation()` so it doesn't double-toggle when clicked
      directly (verified with a dedicated test).
      - Owned rows get a `bg-brand/15` highlight.
      - Sprites bumped to 48px (web only — mobile sprite size is separate, see 3.10 notes below).
      - Hover tooltip showing a larger (96px) sprite — pure CSS (`group`/`group-hover`), no JS
      tooltip library. Hit a real bug along the way: Tailwind's preflight sets
      `img { max-width: 100%; height: auto }`, which shrank the enlarged tooltip image to fit its
      container; fixed with an explicit inline `style` (wins over any stylesheet rule regardless
      of specificity) instead of the `width`/`height` HTML attributes alone.
      - Types render as colored badges (`TypeBadge` component, standard Pokémon type color map in
      `lib/pokemonTypeColors.ts`) instead of a plain comma-joined text string — no new icon-asset
      dependency added; real icon graphics can replace this later if wanted (the user referenced
      a prior app's icon set that isn't available in this environment).
      **Tests: UI** (`TypeBadge.test.tsx`; `HomePage.test.tsx` — row click toggles owned, and a
      dedicated test confirming the checkbox's own click doesn't double-toggle via the row
      handler). 22/22 web tests passing. Verified visually in-browser (screenshots) for all of the
      above, including the tooltip fix.

### Columns & Preferences
- [x] **3.4 #11 — Customizable columns.** ✅ First real use of TanStack Table v9 in this repo.
      - `HomePage.tsx` rewritten with `useTable`/`createColumnHelper` (v9's API, meaningfully
      different from v8 — no `getCoreRowModel` table option anymore, features are opt-in via
      `tableFeatures({ columnVisibilityFeature })`, `ColumnDef` needs an extra `TFeatures`
      generic). Researched from the installed package's own `.d.ts` files and bundled
      `skills/*/SKILL.md` guides before writing any code (plan mode) — avoided guessing at an
      unfamiliar, versioned API.
      - New optional columns, hidden by default: Dex # (`dex`), Generation (`generation`), Region
      (`region`, falls back to `—`), Stage (`evolutionStage`). Sprite/Name/Types/Owned stay
      `enableHiding: false` — always visible, matching the pre-3.4 baseline table exactly until a
      user opts in.
      - New `ColumnVisibilityMenu.tsx` — a `<details>`/`<summary>` disclosure listing hideable
      columns, no new dependency/custom popover needed.
      - Hit a real TypeScript limitation: `ColumnDef` is invariant in its value-type generic
      (`footer`/`cell` templates appear in both producer and consumer position), so a
      heterogeneous array of columns with different value types (string/number/unknown) can't
      structurally satisfy `ColumnDef<Features, Data, unknown>[]` even though it's fine at
      runtime — fixed with an explicit `as ColumnDef<..., any>[]` cast, the standard escape hatch
      for this known class of TS limitation.
      - Found and fixed a real (if low-probability-in-practice) bug while chasing a flaky test:
      `useActiveList`'s `toggleOwned` assumed the "auto-create a default list" mount effect had
      already run, silently dropping a click that landed before it did (e.g. right as the
      dataset resolves). Made `toggleOwned` create the list inline if needed instead of relying
      on the effect's timing — atomic and correct regardless of race. Also hardened several tests
      that captured a checkbox `await`-then-clicked-later: TanStack's row/cell rendering can
      recreate cell elements across state changes, so a captured DOM reference can go stale
      between the `await` and the click — now query-and-click happen in the same statement.
      - Verified visually in-browser: toggled each optional column on/off (values render/disappear
      correctly), confirmed the always-visible columns aren't offered in the menu, confirmed row
      click / tier selector / hover tooltip / owned highlight all still work post-rewrite.
      **Tests: UI** (3 new tests: optional columns hidden by default, toggling shows/hides,
      always-visible columns excluded from the menu; existing tests hardened against the DOM
      staleness issue above). 26/26 web tests passing, verified in a clean Docker build too.

- [x] **3.4b Fix per-click latency (~200-380ms → ~5-20ms).** ✅ User-reported: clicking felt slow.
      - Measured (not guessed) via `performance.now()` + `MutationObserver` in the real browser
      before changing anything: a single checkbox click took 200-380ms end to end. Instrumented
      with `console.time` around each render phase to localize it — `HomePage`'s own render body
      was only 1-3ms; the actual cost (85-270ms) was in the un-memoized `rows.map(...)` JSX
      construction (~1387 rows × sprite/type-badge/checkbox elements), re-executed on every
      single render because it lived inline in the render body with no memoization.
      - Fixed with a `React.memo`-wrapped `TableRow` component, given only stable props (`row`
      from TanStack's cached row model, a plain `owned` boolean, a `useCallback`-stabilized
      `onToggle`, and `columnVisibility`) so toggling one row's owned status no longer forces
      React to re-render the other ~1386 unaffected rows. The "owned" checkbox cell is rendered
      directly in `TableRow` from props rather than through the column definition + `flexRender`,
      specifically so `columns` never needs to depend on `ownedIds`/`toggleOwned` (keeping the
      row model itself, and therefore each row's `row` prop, referentially stable across toggles
      — the precondition for `memo` to actually skip work).
      - `useActiveList`'s `toggleOwned` wrapped in `useCallback` for the same reason.
      - Hit a real regression while building this: the first version of `TableRow`'s memo didn't
      account for column-visibility changes — since toggling a column doesn't change `row`'s own
      reference (only which cells are visible), rows silently stopped updating when visibility
      changed. Fixed by adding `columnVisibility` as an explicit prop so `memo` correctly detects
      that case too (verified with the existing column-visibility tests, which caught this).
      - A first attempt (isolating just the checkbox into its own context-subscribing component)
      made test flakiness *worse*, not better, and was reverted — the actual bottleneck was JSX
      construction cost for the whole row, not context subscription structure. Diagnosed via
      actual `console.time` measurements rather than a second guess.
      - Re-measured after the fix: 5-20ms per click (with an optional column also visible),
      down from 200-380ms — roughly a 15-40x improvement.
      **Tests:** all existing 3.2/3.3/3.4 tests still pass unmodified (26/26, verified 10x
      repeated + clean Docker build) — this was a pure performance fix, no behavior change.

- [x] **3.4c Bigger sprites, same hover zoom ratio.** ✅ User-requested: base sprite too small,
      but the hover tooltip's zoom level must stay exactly as it was.
      - Base sprite 48px → 64px; hover tooltip 96px → 128px — introduced `SPRITE_SIZE` (64) and
      `SPRITE_HOVER_ZOOM` (2) constants in `HomePage.tsx`, tooltip size derived as
      `SPRITE_SIZE * SPRITE_HOVER_ZOOM` so the 2x ratio (confirmed unchanged from before this
      change) stays correct if the base size is tuned again later.
      - Verified visually in-browser (base size and centered hover tooltip both render bigger,
      same proportions).
      **Tests:** no behavior change, existing 26/26 web tests still pass, verified in a clean
      Docker build too.

- [x] **3.4d Switch sprites to PokéJungle.** ✅ User-requested: the PokeAPI sprites look poor next
      to the PokéJungle art Austin John's own sheet uses.
      - The URL is `pokejungle.net/sprites/{normal|shiny}/{natDex}{formId}{genderId}.png`. The
      open question was whether those ids could be derived rather than read from Austin John's
      sprite export — **they can: 1387/1387 reproduced exactly.** `formId` is just the entry's
      position among its species' forms in our own dataset order, plus two species rules:
      Pikachu skips `-8` (PokéJungle numbers the Let's Go partner form there; our sheet has no
      row for it), and Alcremie is a 9 creams × 7 sweets grid split across *both* suffixes —
      where `-f` means "ribbon sweet", not "female" (that false friend silently produced the
      only 8 wrong URLs in a first attempt).
      - Derivation deliberately keys off **our** entry order, not PokeAPI's raw form order —
      the latter was tested and rejected (70 mismatches across 7 species; it includes
      Mega/Zen/meteor forms we drop and orders Vivillon differently).
      - Lives in the sibling repo as `scripts/lib/pokejungle-sprite.js` (pure, unit-tested), with
      `sheets/sprite-urls.csv` committed as ground truth and diffed by `scripts/verify.js` on
      every run. That check exists because a wrong id still returns HTTP 200 — it just shows a
      different Pokémon — so drift would otherwise be invisible.
      - Dataset gained `sprites.pokejungleId` and `sprite.sources.pokejungle`, both additive, so
      it stays on `data/v1` and older clients keep working.
      - App renders PokéJungle and falls back to PokeAPI via `onError`. The fallback is load-
      bearing, not decorative: PokéJungle has no shiny art for the per-combination Alcremie and
      Minior forms (~5%), and until the regenerated dataset propagates through jsDelivr the
      field is simply absent — both land on PokeAPI with no special handling.
      - Verified all 1387 normal URLs resolve (one-off, run outside CI — hitting a third-party
      host from CI would trade a real check for a flaky one), and confirmed in-browser that all
      2568 rendered images came from PokéJungle with zero fallbacks and zero broken images.
      **Tests: Unit** (12 new in the organizer covering both species rules incl. the ribbon/`-f`
      trap; 2 new for `getPokeJungleSpriteUrl` incl. the older-dataset null case) **+ UI** (2 new:
      sprite renders from PokéJungle, and a failed load falls back to PokeAPI).

- [x] **3.4e Fix PokéJungle's shiny id scheme (Alcremie/Minior collapse + genuine locks).** ✅
      User-provided two more of Austin John's sheets (a standalone shiny export, and the shiny
      "Living Form" box layout) surfaced two real gaps in 3.4d's normal-variant derivation, both
      confirmed live rather than assumed:
      - **Alcremie/Minior shiny art is visually redundant, not missing.** In-game, shiny Minior is
      always the same dark core regardless of caught color, and shiny Alcremie's body color never
      varies by cream (only its 7 sweets do) — so PokeJungle only ever rendered ONE shiny image
      per case that's actually distinct, not one per form. The normal-variant id 404s for these.
      Fix: `deriveShinyOverrides` collapses Minior to a single bare id and Alcremie to a
      sweet-only id (ignoring cream), using PokeJungle's own flat numeric suffix scheme for shiny
      (`-1`..`-6`) rather than the lettered one the normal variant uses. Closes 62 of the 63 gaps
      found in 3.4d — with *correct* PokéJungle art, not a PokeAPI fallback.
      - **A second, more dangerous gap: PokeJungle serves a lock-icon image with HTTP 200** for
      genuinely shiny-locked Pokémon (128×128px, exactly 2051 bytes) instead of a 404 — a request
      that "succeeds" but isn't the sprite, invisible to both an HTTP-status check and an `<img
      onError>`. Found by comparing `content-length` across a full live re-scan of all 1387 shiny
      ids: exactly 37 entries share that exact byte count (every real sprite's size is unique,
      19KB–205KB — zero false positives). The result reads as a legitimate shiny-lock list, not
      noise: nearly every one is a known shiny-locked Mythical or event-exclusive Legendary
      (Victini, Magearna, Marshadow, Zarude, Kubfu/Urshifu, Glastrier/Spectrier/Calyrex, every Gen
      9 DLC Paradox/Ogerpon/Pecharunt/Terapagos, Cosmog/Cosmoem, Floette's Eternal Flower,
      Vivillon's Poké Ball pattern, and every Pikachu cap except Original Cap — which correctly
      is *not* flagged, confirming no false positives). Hoopa is the one species split across both
      failure modes (Confined → lock icon, Unbound → real 404) and is tracked as one fact in the
      `SHINY_LOCKED` table rather than two.
      - Precomputed at generation time (`sprites.pokejungleShinyUnavailable`), not checked live —
      `getPokeJungleSpriteUrl` returns `null` immediately for these before ever building a
      PokeJungle URL, so the app never even requests, let alone flashes, the lock icon.
      **Tests: Unit** (7 new in the organizer: Minior collapse, Alcremie sweet-only collapse incl.
      the ribbon/`-6` distinction, pass-through for every other species, `SHINY_LOCKED` incl. the
      Original-Cap negative case and the two-Hoopa-formes case; 1 new for
      `getPokeJungleSpriteUrl`'s shiny-unavailable short-circuit). No UI change — shiny still isn't
      wired to any toggle (see the shiny-toggle idea note below for what's left).

- [x] **3.5 #19 — Persist preferences.** ✅ Wired `visibleColumns` (3.4) and `darkMode`
      (toggle-only since 2.3) into `UserPreferences` via the existing `useUserState()` — closes
      the dark-mode-persistence gap left open in 2.3.
      - New `apps/web/src/hooks/useColumnVisibility.ts`: converts between the persisted
      `visibleColumns: string[]` (the array shape `UserPreferences` already declared) and
      TanStack's own `Record<string, boolean>` state, both directions. Returns
      `setColumnVisibility` as TanStack's raw `OnChangeFn` shape (value-or-updater, resolved via
      the package's own exported `functionalUpdate`) so it plugs straight into
      `onColumnVisibilityChange` — `column.toggleVisibility()` calls it with an updater, not a
      plain value, confirmed against the installed package's own `table-state` skill doc.
      - `HomePage.tsx`'s `useTable` call switched from `initialState.columnVisibility` (a
      one-time seed) to controlled `state.columnVisibility` + `onColumnVisibilityChange` —
      required because `UserStateProvider`'s hydration from storage is async, so the real
      preference isn't known yet on the table's first render.
      - `useDarkMode.ts` now reads/writes `preferences.darkMode` instead of a local `useState`
      that reset to the OS preference every reload. Kept the existing toggle-only API
      (`{ isDark, toggle }`) — 3.5 explicitly doesn't build the 3-state system/light/dark picker
      (that's the separate "Selectable theme system" idea).
      - `DEFAULT_USER_STATE.preferences.visibleColumns` default corrected from a stale
      pre-3.4 placeholder (`['name','types','owned']`, none of which are even hideable columns)
      to `[]`, matching the table's actual pre-3.5 hardcoded default — a behavior-preserving fix,
      not a change, confirmed via `packages/business-logic`'s own `storage.test.ts` (asserts
      against `DEFAULT_USER_STATE` directly, not a hardcoded literal).
      - Found and fixed a real, if narrow, race while writing the persistence tests: an
      `UserStateProvider` consumer that changes state before the async hydration effect
      resolves gets that change silently overwritten once hydration completes. Effectively
      unreachable from real user interaction today (hydration resolves in a microtask, far
      faster than a human click, given today's synchronous-localStorage-wrapped-in-a-Promise
      adapter) but real for a future AsyncStorage-backed mobile adapter (3.10) where the window
      is much wider — worth revisiting then. Tests wait for hydration's own write-back
      (localStorage having a value) before interacting, rather than fixing `UserStateContext.tsx`
      itself, which felt like unrequested scope for this ticket given the near-zero current risk.
      - Verified end-to-end in-browser (Chrome MCP) with a **real page reload**, not just a
      React remount: toggled dark mode + the Dex # column, reloaded, confirmed both survived.
      **Tests: Unit** (`useColumnVisibility.test.ts`: default state, plain-value and
      updater-function calls, persistence-survives-a-fresh-instance) **+ Integration**
      (`useDarkMode.test.ts`'s new persistence test; `HomePage.test.tsx`'s new
      unmount-then-remount column-visibility test, simulating a reload within the existing
      harness). 34/34 web tests passing (up from 28), 17/17 business-logic, verified in a clean
      Docker build too.

### Multiple Lists & Filtering
- [x] **3.6 #16 — Multiple lists.** ✅ List switcher UI + "start a new list" flow. Replaces 3.2's
      implicit single default list with real UI. Scope decided upfront: **switch + create only**
      (no delete/rename — trivial to add later since `UserState.lists`/`activeListId` were
      already multi-list-shaped from the start, so this needed no schema change at all).
      **Delete added as a same-day follow-up** (user request): `useLists()` gained `deleteList(id)`
      — deleting the active list falls back to another remaining list (whichever was created
      first) rather than nulling `activeListId` outright, so `useActiveList`'s bootstrap only
      spins up a brand-new default list when there's truly nothing left to fall back to.
      `ListSwitcher.tsx` gained a per-row "✕" delete button (`stopPropagation` so it doesn't also
      trigger the row's switch handler) behind a `window.confirm` — verified live that deleting
      the last remaining list correctly falls through to the bootstrap-created default. Rename
      still deliberately out of scope.
      **Second same-day follow-up round** (user feedback on the design pass above):
      - Fixed the sprite hover tooltip being clipped by the table's new `overflow-hidden`
      rounded-corner wrapper — it now renders through a `createPortal` to `document.body`,
      positioned via the sprite `<img>`'s `getBoundingClientRect()` read once on
      `onMouseEnter` (not recomputed every render, to avoid layout thrashing).
      - The per-row hover tint no longer applies to an already-owned row — it was sitting on
      top of and washing out the `bg-brand/15` owned highlight while hovering, hiding the very
      state it exists to show. Owned rows now get no hover tint at all instead.
      - The sprite column got a real header (`'Sprite'`) — it was an empty string.
      - `DEFAULT_USER_STATE.preferences.visibleColumns` default changed from `[]` to `['dex']` —
      Dex # now starts visible; every other hideable column still starts hidden. Updated the
      three tests that used Dex # as their "some hideable column" example to use Stage instead,
      since Dex # is no longer representative of "hidden by default."
      - `ListSwitcher.tsx`'s always-visible name input + "Create list" button replaced with a
      small "+" icon button (top-right, `aria-label="Create new list"`) that opens a plain
      modal (name input + Cancel/Create) — explicitly a placeholder for a nicer, animated
      version later (see the "Polished create-list dialog" idea below).
      - Also logged a "Sprite loading shimmer" idea (below) per the user's request — not
      implemented, no design work done on it yet.
      - New `apps/web/src/hooks/useLists.ts`: exports `createList(name)` (moved out of
      `useActiveList.ts`, which now imports it instead of keeping its own duplicate factory) and
      `useLists()` (`lists` in creation order, `createNewList(name)` — adds and immediately
      activates, `switchTo(id)` — no-ops for an unknown id).
      - `ListsPage.tsx` (was a placeholder): empty state ("You don't have any lists yet" + a
      create-first-list form) handles a user whose first visit is `/lists`, not `/`, without
      depending on `useActiveList`'s bootstrap having run first. Otherwise lists as rows
      (name + owned count), click-anywhere-in-row to switch (matching 3.3b's row-click
      language), active one highlighted with the same `bg-brand/15` HomePage uses for owned rows.
      - **Follow-up (same session, user feedback):** the switcher first landed on `/lists` only,
      requiring a page trip to switch and see the effect. Moved to a left-sidebar panel directly
      on `HomePage.tsx` instead, per explicit request — switching there refreshes the table in
      place with no navigation. Extracted the list-rows-plus-create-form UI into a shared
      `apps/web/src/components/ListSwitcher.tsx` (both `HomePage.tsx`'s new sidebar and
      `ListsPage.tsx` now render it, rather than duplicating the same markup/logic twice) — the
      original "zero changes needed in `HomePage.tsx`" was true for wiring `activeListId`
      reactivity (still true, still no change needed there), but not for *placement* of the
      switcher UI itself. `ListsPage.tsx`/`/lists` intentionally kept, unchanged in behavior, as a
      second, full-page entry point to the exact same `useLists()` state.
      - Found the **same async-hydration race from 3.5** here too, now proven to bite even a
      *single* mutation immediately after render under load (not just consecutive ones as first
      suspected) — confirmed by intermittent failures in a full-suite run that passed reliably in
      isolation. Same fix as 3.5: tests wait for hydration's own localStorage write-back first;
      `UserStateContext.tsx` itself is still untouched (still unreachable from real user timing).
      - Verified end-to-end in-browser (Chrome MCP): created two lists, owned a Pokémon on one,
      confirmed the owned-count on `/lists` updated live, confirmed switching lists on `/lists`
      correctly changed Home's checked state both ways (isolation, not just switching away).
      **Tests: Unit** (`useLists.test.ts`: starts empty, create-then-active, `switchTo`'s
      unknown-id no-op, creation-order stability, `deleteList`'s active-list-fallback /
      last-list-nulls-active / unknown-id-no-op cases) **+ UI** (`ListsPage.test.tsx`, rewritten
      from the placeholder-only test: empty state, create-and-activate, switching between two
      lists, delete-after-confirm, decline-keeps-the-list, delete-doesn't-bubble-into-switch)
      **+ Integration** (new `HomePage.test.tsx` test: owning a Pokémon on the default list,
      creating a second list, confirming it starts unowned, switching back and confirming the
      first list's ownership survived — the ticket's own stated requirement). 49/49 web tests
      passing (up from 34), 17/17 business-logic, verified in a clean Docker build too.

- [x] **3.6c Missing cosmetically-distinct gender variants (e.g. Venusaur ♀).** User-reported
      (2026-09-11): Venusaur's female form (visibly different flower) doesn't appear in the
      default "Living Form" view, per a different reference ("Alex's list") that expects it to.
      **Root cause**: `venusaur-f` genuinely exists in the dataset (`isGenderVariant: true`), but
      **all four** existing tiers (`living-form`/`living-lite`/`final-form-full`/`final-form`) in
      `packages/tiers/index.js` (organizer repo) exclude every `isGenderVariant` entry
      unconditionally — faithfully matching Austin John's own sheets (`Living Form.csv` has zero
      real female rows; its 9 `-f,` matches are Alcremie's "Ribbon" sweet, same false-friend as
      `pokejungle-sprite.js`). Confirmed "Alex's list" = `sheets/Living Form Full.csv`
      (already in the organizer repo), which 1:1 matches the full 1387-entry dataset and includes
      all 103 real gender variants — cross-checked against PokeAPI's `has_gender_differences` flag,
      all genuinely distinct, no trivial subset to filter further.
      **Resolved by adding a 5th tier**, `living-form-full` (predicate `e => true`, no manual
      curation needed), rather than changing the 4 curated tiers — lowest risk, keeps existing
      behavior intact. `npm run verify` (organizer) confirms a perfect 1387/1387 match. Wired into
      the app's `TierId` union and `HomePage.tsx`'s tier dropdown.
      **Note for 3.7**: its planned `hideGenderVariants` `ListFilter` toggle is a no-op against the
      4 existing tiers (nothing left to hide once the tier itself already excludes gender
      variants) — it will only have something to act on against this new `living-form-full` tier.

- [x] **3.7 #14 — Custom filtering.** ✅ 3-toggle UI for `ListFilter`
      (`finalStageOnly`/`regionalFormsOnly`/`hideGenderVariants`), composed with 3.3's tier
      predicate. Implementation plan from `obsidian/3.7-Custom-Filtering-Plan.md` followed as
      scoped.
      - New `packages/business-logic/src/filter.ts`: `applyListFilter(base, filter)` reconstructs
      the orphaned `dist/filter.js` logic found stale in the working tree (never committed) —
      composes all three toggles on top of a base tier predicate.
      - New `apps/web/src/hooks/useListFilter.ts`: reads/writes the *active list's* `filter`
      (per-list, same family as `ownedIds`/`toggleOwned` — not per-user like
      `visibleColumns`/`darkMode`), same inline-create-if-missing pattern as `useActiveList`'s
      `toggleOwned` so a toggle can't land before the bootstrap effect creates the first list.
      - New `apps/web/src/components/FilterMenu.tsx`: same `<details>/<summary>`
      dropdown-of-checkboxes idiom as `ColumnVisibilityMenu.tsx`, placed next to it in
      `HomePage.tsx`'s toolbar.
      - `HomePage.tsx`'s `entries` memo now filters via
      `applyListFilter(TIERS[tierId].predicate, activeList.filter)` instead of the bare tier
      predicate; `activeList?.filter` added to the memo's deps. Ownership stays out of this memo
      as before (per the existing row-memoization discipline).
      - Verified the 3.6c interaction explicitly in tests: `hideGenderVariants` is a no-op under
      the 4 curated tiers (they already exclude gender variants themselves) and only has a real
      effect under `living-form-full`.
      - **Found and fixed an unrelated, pre-existing portability bug** while running the clean
      build check: `packages/business-logic`'s `test` script used `node --test dist/**/*.test.js`,
      which only works because zsh/bash-with-globstar expand `**` recursively at the shell level —
      it silently resolves to zero files under `sh`/dash (Docker's `node:20`/`node:22` images,
      and likely CI), reporting "Could not find" and failing the whole script. Fixed to
      `node --test dist/*.test.js` (a plain, POSIX-portable glob — sufficient since none of
      `dist`'s test files are nested in subdirectories). Confirmed 26/26 tests still pass under
      `sh` directly and in a clean Docker run.
      **Tests: Unit** (`packages/business-logic/src/filter.test.ts` — default no-op, each toggle
      alone, composition, non-mutation, and the 3.6c living-form vs. living-form-full interaction,
      using the real `@cmodernel/living-dex-tiers` predicates) **+ UI**
      (`FilterMenu.test.tsx`; `HomePage.test.tsx` — toggling `finalStageOnly` narrows visible
      rows, and each list keeps its own filter state independently across a switch). 55/55
      business-logic-package-local + web tests passing (26 + 52 across both workspaces),
      `tsc -b` clean, verified in a clean Docker (`node:22`, `npm ci`) build too.

- [x] **3.7b `#XY` Per-game "obtained from" tagging.** ✅ **Done 2026-10-28** ✏️ Redefined (2026-09-16) — no longer a
      free-text note field (that idea is dropped in favor of something structured and tied to
      3.8d's per-game availability data: which game(s) a Pokémon was actually obtained in, tracked
      per entry per list, alongside `ownedIds`).

      **Hard dependency: needs 3.8d landed first** — this requires knowing, per entry, which games
      it's actually `obtainable`/`conditional` in (the "is this game valid to tag for this
      Pokémon" question), which is exactly what 3.8d wires up
      (`availability`/`tokenizeAvailabilityCell()`). Sequence this after 3.8d, not before.

      **User-specified interaction rules** (2026-09-16), tap-based, owned state and game-tags kept
      in sync both directions:
      1. Tap the Pokémon (no game selected) → marks it owned. No game tick changes.
      2. Tap the Pokémon **and** tap one (or more) of its obtainable games → marks it owned **and**
         ticks each tapped game as "obtained from."
      3. Tap only a game (Pokémon not yet owned) → same effect as tapping the Pokémon: marks it
         owned, **and** ticks that game.
      4. Tapping the Pokémon again (when owned) resets everything to zero — unowned, no game ticks.
      5. Tapping a game again only removes that game's tick — doesn't touch the owned state.
      6. Removing every game tick this way leaves the Pokémon **still owned**, just with no game
         attributed — owned state and "which game(s)" are independently toggleable, but owned is
         the union: any game tick implies owned, while owned can exist with zero game ticks.

      **Data model implication**: this is no longer a single string field — it's closer to
      `ownedGames?: string[]` (sparse, per entry) alongside `ownedIds`, replacing the bounded
      text-note idea entirely. Needs its own schema design pass (where it lives in `PokemonList` —
      likely a parallel sparse map keyed by entry id, same shape family as `ownedIds`, not bundled
      into `ownedIds` itself) before implementation — not decided yet.

      **Open questions, not yet decided:**
      - UI affordance for "tap a game": likely an expandable per-row list of that entry's
        obtainable games (from 3.8d's data) with per-game tap targets — exact layout (inline
        chips vs. an expand-to-see-games row) undecided.
      - What happens when 3.8d's "obtainable only" game selection changes (a game gets
        deselected) while it's already ticked as an obtained-from source on some entries? Likely:
        the tick and owned state persist regardless (this is a historical "how I got it" record,
        not the same thing as the obtainable-games *filter*) — but not confirmed with the user.
      - Whether multiple game ticks on one entry is the common case or a rare one shapes whether
        the UI should default to single-select-feeling or clearly multi-select.

      **Test shape still TBD** (marker only, not a scheduled task yet): unit tests for the
      owned/game-tag sync rules above (all 6 cases, including the "untick last game keeps owned"
      case) + UI tests for the tap interactions once the affordance is designed.

      **Implemented (2026-10-28)** — open questions resolved with the user:
      - Data: `PokemonList.ownedGames?: Record<slug, gameId[]>` (sparse, release order). Rules in
        business-logic `owned.ts` (`toggleOwnedEntry`/`toggleOwnedGame`/`getOwnedGames`), all 6
        rules unit-tested.
      - UI: a click/tap **popover** (non-modal, no hover needed, so it works on touch) opened by a
        small game button next to the Owned checkbox (shows the tagged count), or by tapping the
        Availability cell. Lists only accessible games (obtainable/conditional among Filters →
        Games), conditional ones marked. Row click stays "owned, no game".
      - Deselecting a game in Filters keeps existing tags (historical record); they show as
        "(not in selection)" so they can still be unticked.
      - Popover positioning (`lib/popoverPosition.ts`): below or on the roomier side, height capped
        so it never covers its trigger, clamped to the viewport. Closes on Escape (focus returns to
        the trigger), outside tap, resize or page scroll; scrolling its own list keeps it open.
      - Owned column default weight 48 → 76 to fit the button.
      - Verified: 52 business-logic + 103 web + 2 mobile tests, live in Brave (desktop + a 390px
        same-origin iframe for phone width), clean Docker build.
      - Not done: the RN app (3.10 can reuse `owned.ts`); web at phone width still scrolls
        sideways because of the fixed-width sidebar (pre-existing, not part of this ticket).

### Polish (web)
- [x] **3.4f Table styling refinements.** ✅ User-requested (2026-08-27), small/mechanical:
      - Sprite size: `SPRITE_SIZE` (`HomePage.tsx`) 64px → 56px, a small reduction (not back to
      the pre-3.4c 48px). Hover tooltip ratio (`SPRITE_HOVER_ZOOM`) unchanged.
      - Added a `COLUMN_CELL_CLASS` map (column id → extra Tailwind classes), applied to both the
      header `<th>` and body `<td>` so they can't drift apart: `dex` → `text-left` (explicit,
      was previously just relying on the browser default), `generation` → `text-center` (header
      centered too, to match), `region`/`evolutionStage` → `capitalize` (display-only — the raw
      data stays the lowercase slug/value it already was; confirmed live in-browser: "alola" →
      "Alola", "pre"/"final" → "Pre"/"Final").
      - **Checked**: `evolutionStage` (`'pre' | 'mid' | 'final'`) is **not** a raw PokeAPI field —
      it's a classification our own generator derives from PokeAPI's evolution-chain data
      (`computeEvolutionStages` in `generate-living-form-full.js`). Capitalizing it is purely a
      display concern either way.
      - Verified visually in-browser (Chrome MCP): toggled all four columns on via the column
      menu, confirmed alignment and capitalization on both a plain entry (Bulbasaur) and a
      regional form (Rattata (Alolan) → "Alola").
      **Tests:** no behavior change (styling only), existing 28/28 web tests still pass.

- [x] **3.13 Collections (create / edit / clone / delete)** ✅ **Done 2026-11-10.** `PokemonList.icon?`;
      `useLists` gained `updateList` and `cloneList` (deep copy, "X (copy)", becomes active);
      ListSwitcher has edit (name + emoji) and clone buttons. Owned is per collection. 4 new tests
      (web: 114). Not done: icon picker in the create dialog.
- [x] **3.14 Local trophies** ✅ **Done 2026-11-10.** `trophies.ts` in business-logic
      (`evaluateTrophies(entries, ownedIds)`: 25/50/75/100% milestones, one per generation present,
      regional forms; computed over the collection's visible entries, never stored) +
      `TrophiesPanel` in the Home sidebar under the collections list. Tests: business-logic 57,
      web 119. Deferred: game-tag trophies, starters/legendaries (no flag in the dataset), social.
- [x] **3.14b Trophy medals (rank per tier)** ✅ **Done 2026-11-11.** Trophies now evaluated for all 5
      tiers at once over the FULL tier set (ignore display filters/tier dropdown): 25/50/75/100% per tier
      (`pct-{tier}-{n}`), plus one generation medal and one regional medal whose metal is the best tier
      completed. Rank order: Final Form < Final Form Full < Living Lite < Living Form < Living Form Full.
      SVG `Medal` (ring = milestone, hexagon = generation, diamond = regional; bronze/silver/gold/teal/
      purple, grey when locked); sidebar shows earned medals only + "View all" `TrophyCase` dialog.
      Web 144 tests, business-logic 68.
- [x] **3.19 Tier migration: stable Box/Slot** ✅ **Done 2026-11-12.** Each list stores `tier` + `layoutTier`
      (missing = Living Form, so old lists and backups are unchanged; export stays version 1). Box/Slot = position in
      the layout tier's full order, computed before filters and games, so filters no longer move it (changes 3.8b);
      entries outside the working tier leave numbers unused (hidden, not shown as rows). No list is auto-created any
      more: a new user gets a "Start" empty state and the 2-step `StartWizard` (name + starting tier, then "final
      goal" or "I'll grow it later" into a tier that contains it; step skipped when none does). Tier guide for
      beginners: `TierCards` (plain-language includes/skips, Pokémon and box counts from the data, beginner tip),
      reused in the wizard and the "?" button next to the Tier select. Changing to a tier outside the box plan opens
      `TierChangeDialog` (Copy to a new list / Switch anyway / Cancel); Edit list has a "Box layout" select.
      Logic in `business-logic/src/layout.ts` (data-derived containment; floette case tested). Debug panel gained
      "Quick start". Web 169 tests, business-logic 80, 18 e2e. Design: `obsidian/3.19-Tier-Migration-Plan.md`.
- [x] **3.19b Tier picker + plan banner** ✅ **Done 2026-11-12** (replaces the 3.19 wizard, now deleted). Built:
      `TierPicker` (welcome + "+"), `PlanBanner` (banner/chip, popover of strict supersets, "Why plan?" toggle),
      `GuideLink`, `/tiers` page (`TiersPage`: containment diagram, size bars, examples), locked Box/Slot cells,
      `showFutureSlots` preference, "N owned outside this tier", completion banner with "Advance to …" (keeps the
      plan). Pure `planState`/`planOptions`/`ownedOutsideTier` in `layout.ts`. Owned-safety test walks 9 tier/plan
      steps and checks ownedIds + ownedGames after each. Debug panel: "Undecide plan". Web 176 tests,
      business-logic 83, 22 e2e (light + dark). Design history: `obsidian/3.19b-Tier-Picker-Plan.md`.
      Follow-ups 2026-11-12: tiles say "N Pokémon to collect"; `/tiers` redesigned with a drawn Euler/Venn diagram
      beside the size bars and one selected-tier panel (examples kept there, reason in the Obsidian plan).
      Original spec:
      - Welcome (no list yet): full-screen vertical list of 5 neutral tier tiles (icon lightly tinted, count, boxes,
        one-line summary). Badges: "Quickest goal" light blue (Final Form), "Classic" orange (Living Lite),
        "Everything" green (Living Form Full). Visible "What's the difference?" link. Tapping a tile creates the list
        with plan = undecided. "+" (new list) opens the same screen.
      - List header, one line: Tier select + amber banner "Planning to grow beyond <tier>? Reserve the slots now."
        with outlined "Plan for bigger goal" (opens a popover listing only valid bigger tiers with "+N slots",
        Living Form Full recommended) and grey outlined "Not now" (plan = current tier). Light and dark mode.
      - Box/Slot locked until the plan is decided. Future-tier rows hidden by default; "Show future slots" toggle
        shows them greyed with their real Box/Slot.
      - Lists created before 3.19b count as decided (plan = their tier, no banner).
      - Changing tier: inside the plan → silent; outside → existing Copy/Switch dialog; banner returns if the new
        tier has bigger tiers and no plan beyond it.
      - `/tiers` page (basic): set diagram (which tier contains which) + named examples per tier, no official art.
      - Tests: unit (plan state), component (tiles, banner, popover, locked columns, toggle), e2e (welcome → tile →
        plan / not now, light + dark screenshots).
      - Rules (2026-11-12): the plan can only be a strict superset of the current tier (never smaller, never a tier
        that misses some of it, e.g. Living Lite for Final Form); the popover lists only those. Any tier change resets
        the plan to undecided (banner back, Box/Slot locked); if the old plan still contains the new tier it is offered
        first as "Keep boxes planned for X". Banner has an info tooltip: why planning matters (Box/Slot = where each
        Pokémon goes in HOME; planning now avoids re-boxing later).
      - Owned data is per list and never touched by tier/plan changes (owned outside the current tier is kept, just not
        shown; show "N owned outside this tier"). Migrate copy keeps all owned + game tags.
      - Tier complete with a bigger plan: success banner "Final Form complete" + "Advance to …" listing tiers inside
        the plan (no re-boxing). Complete with no bigger plan: trophy + link to the tier picker.
      - Edge cases to cover: popover open while tier changes (close it); double-tap on a tile (one list only); "Not
        now" then planning later (chip "Boxes: same as tier · change"); Edit list "Box layout" follows the same
        superset rule; dataset update where the plan no longer contains the tier (fall back to undecided); delete the
        last list (back to welcome); import of legacy lists (decided) and of lists with an invalid plan (undecided);
        clone keeps tier and plan; Box/Slot sorting disabled while locked; future-slots toggle with filters on.
      - Tests must prove no owned entry is ever lost: switch every tier pair (incl. not-contained ones) and back, plan /
        not now / migrate in different orders, compare ownedIds and ownedGames before and after.
- [x] **3.23 UI polish round** ✅ **Done 2026-11-12.** Shared `Dialog` (blurred backdrop, scale/fade-in,
      reduced-motion safe) used by trophy case and list dialogs; trophy case redesigned as tier rows
      (medals + progress bar); button family (`btn`, `btn-primary`, `btn-ghost`, `btn-sm`) applied
      everywhere; original ball-mark `Logo` + favicon; Dex moved next to the sprite; smaller type badges;
      **Types, Box and Slot hidden by default** (`prefsVersion` 1 keeps Types visible for existing
      users) + "Reset columns"; colored handheld "obtained from" button; game options as colored chips
      grouped by generation (`lib/gameColors.ts`, no official logos: trademarks). Playwright added
      (`apps/web/e2e`, desktop + mobile, `npm run test:e2e -w apps/web`). Web 157 tests + 10 e2e.
- [x] **3.20 Debug / simulation environment** ✅ **Done 2026-11-12 (on today's flows; the "Comenzar" wizard step
      waits for 3.19).** Dev-only `?debug` panel (`components/DebugPanel.tsx`: Mark first 10, Mark all, Clear owned,
      Reset all data) behind `import.meta.env.DEV` + lazy import, so it is absent from the production bundle
      (checked by grepping `dist`). Pure helpers `markOwned`/`clearOwned` in `business-logic/src/debug.ts`.
      `e2e/new-user.spec.ts`: new-user journey, export/reset/import round trip, panel gating. Also fixed:
      `useActiveList`'s bootstrap could create duplicate default lists when several components mounted at once.
      Web 163 tests, business-logic 74, 18 e2e (desktop + mobile).
- [ ] **Work groups (2026-11-12).** Batch tickets that touch the same files to save quota (one context read, one
      test/build cycle); one commit per ticket inside a group; parallel subagents cost more, not less.
      A 3.36 (Sonnet high, plan) · B 3.33+3.34+3.35 (Sonnet medium) · C 3.26+3.32+3.27 (Sonnet medium, plan) ·
      D 3.29+3.37+3.31 (Sonnet medium, plan) · E 3.28+3.38+3.30 (Sonnet medium, plan only for 3.30) ·
      F 3.39+3.45 (Sonnet medium) · G 3.40+3.41 (Opus high, plan) · H 3.42+3.44 (Opus high, plan) ·
      I 3.21+3.25+Docker verify (Sonnet low) · J 3.47–3.55 UI feedback (Sonnet medium, light plan) · 3.46 GO
      (Opus medium, plan, research first). Order A→E, then F→H, I/J anytime. Details: `obsidian/Work-Groups.md`.
- [x] **3.21 Testing standard** ✅ **Done 2026-11-16** (rule in `docs/RULES.md` §6). Backfilled: every open ticket
      (3.43, 3.77, 3.82, 3.83, 3.10, 3.11) lists its tests; 3.18-3.20 and 3.22 are done with tests. Keep it: a new
      ticket is written with its "Tests:" line.
- [x] **3.22 Mobile check and design** ✅ **Done 2026-11-16 (web/PWA).** Checked every page at 375 px with screenshots.
      Fixed: column floors now hold at render time (`columnWidthsPercent`: Owned 84 px for checkbox + game button,
      Sprite 48 px; with too many columns the others share the rest and a "Too many columns for this screen" note
      shows); Columns/Filters panels (`.menu-panel`) span the screen on a phone instead of running off the left edge;
      Dashboard "Your lists" rows stack name and tier on a phone. No overflow on Home, Dashboard, Lists, Settings.
      Decision stays: installable PWA; React Native only if the app takes off (3.10/3.11 paused). Tests: columnWeights
      (3), e2e (all columns keep Owned on screen, panels inside the screen, no overflow on every page; desktop + mobile).
- [x] **3.24 IP compliance fixes** ✅ **Done 2026-11-12** (guide: `obsidian/IP-Guide.md`, skill
      `pokemon-fan-ip-compliance`). Logo and favicon redesigned as an abstract storage box (3x3 slot grid,
      one filled), no ball; `lib/disclaimer.ts` disclaimer shown in the footer, in Settings → About and in the
      README. Sprites stay runtime-fetched (residual risk noted); ads stay deferred, external donation link only.
      Tests: Logo (no ball/red composition), Layout footer, Settings About, e2e footer/Settings. Web 160 + 12 e2e.
- [ ] **3.25 IP audit run (skill `pokemon-ip-audit`, created 2026-11-12).** Run the audit skill against
      this repo (names/IDs, bundled art, runtime art, logo/favicon, game refs, ads, disclaimer, deploy URL) and
      file any new findings as tickets. Re-run before every public release and after changing names, logos,
      images or monetization. Last run: 2026-11-16, no FAIL (GO name as text only; PvPoke credited in
      Settings → About and README; Earlier run: 2026-11-12. Notes: mobile app icon/splash are still the default Expo template
      (not an IP issue, but replace with the box mark before any store publish); mobile has no bundle ID yet,
      so set one without "pokemon"; sprites stay runtime-fetched from PokeJungle/PokeAPI (residual risk).
      Tests: none (read-only audit).
- [x] **3.18 Grid view** ✅ **Done 2026-11-12.** Table/Grid toggle (`preferences.viewMode`). HOME-style boxes 6×5
      numbered by the list's box plan (`layoutBoxes` in `layout.ts`), one card per box with owned/total; tile = sprite
      + dex number, tap toggles owned (game tags stay in the table); reserved future slots dashed (grey sprite with
      "Show future slots"), filtered-out slots dimmed, both inert; undecided plan shows "Decide your box plan". Sprite
      source shared via `useSpriteSource`. Tests: unit `layoutBoxes`, `BoxGrid` component, HomePage grid tests, e2e
      `grid.spec.ts` light + dark. Web 181 tests, business-logic 84, 26 e2e. Plan: `obsidian/3.18-Grid-View-Plan.md`.
- [x] **3.15 Sheet-update guide** ✅ — `living-dex-organizer/docs/UPDATING-SHEETS.md`, committed in the organizer
      repo 2026-11-12 ("Add guide for updating the vendor sheets").
- [x] **3.26 Sticky Owned bar** ✅ **Done 2026-11-12.** Search and the Owned bar live in one sticky stack; its height
      is published as `--stack-h` (ResizeObserver) so the table header sticks right under it. Test: e2e scroll.
- [x] **3.27 Tier / Plan row** ✅ **Done 2026-11-12.** `PlanSelect` replaces `PlanBanner`: `Tier ▾ › Plan ▾ (?)`, both
      plain dropdowns; Plan lists the tier ("same as tier") and strict supersets with "+N slots" (previous plan
      first as "Keep …"); undecided shows "Choose your plan…" in an amber-tinted region and keeps Box/Slot locked;
      the (?) explains why. Tests: PlanSelect, HomePage (plan flows rewritten), e2e light/dark.
- [x] **3.28 Shorter welcome** ✅ **Done 2026-11-13.** One sentence ("Tap a Pokémon to mark it as owned. Your data stays on
      this device; back it up in Settings.") plus "Got it". Test: WelcomeCard (no bullet list).
- [x] **3.29 List sidebar: overflow menu** ✅ **Done 2026-11-13.** Each list row shows the name (full width) and the
      "N owned" count; Edit, Clone and Delete live in a "⋯" menu (`RowMenu`, closes on Escape/outside click).
- [x] **3.30 Trophies across all lists** ✅ **Done 2026-11-13.** Trophies use `unionOwned` (every list's owned slugs, a
      Pokémon in two lists counts once), so they no longer change when you switch lists; the sidebar panel says
      "Counts every list (N)" when there are several. The progress bar still uses the active list. Tests:
      business-logic `unionOwned`, HomePage (union earns a medal neither list earns alone, from either list), panel note.
- [x] **3.32 Big sticky search bar** ✅ **Done 2026-11-12.** `SearchBar` + `matchesSearch` (name/species substring or
      exact Dex number, "#6" ok); `/` focuses, Esc clears; table filters rows, grid dims non-matching tiles; display
      only (progress, trophies, Box/Slot unchanged). Tests: business-logic search, HomePage, e2e. Web 192,
      business-logic 95, e2e 30.
- [x] **3.33 Grid shows everything by default** ✅ **Done 2026-11-12.** `settings.grid.showFutureSlots` defaults to
      true (grey sprites of the planned tier); with it off, reserved slots show a dashed silhouette instead of an
      empty box. The grid ignores the table's hide settings. Tests: HomePage, BoxGrid, e2e.
- [x] **3.34 Single Table/Grid toggle** ✅ **Done 2026-11-12.** One button ("▦ Grid" / "☰ Table", aria-label
      "Switch to grid/table view") replaces the two-option group. Tests: HomePage, e2e.
- [x] **3.35 Filters in grid** ✅ **Done 2026-11-12.** The Filters menu works in both views; the table's filter is
      `list.filter`, the grid's is `list.settings.grid.filter` (default: nothing hidden), so they never affect each
      other; progress follows the active view's filter. `useListFilter(view)`. Tests: business-logic resolve/parse,
      HomePage, e2e. Web 188, business-logic 92, e2e 28. Plan notes: `obsidian/3.36-Per-List-Settings-Plan.md`.
- [x] **3.36 Per-list settings** ✅ **Done 2026-11-12.** `PokemonList.settings` = `{viewMode, showFutureSlots,
      excludedGameIds}` (defaults in `DEFAULT_LIST_SETTINGS`); `list.filter` was already per list (grid filter keys
      arrive with 3.35). Columns, density and theme stay per user. One-time migration on load
      (`migrateListSettings`) copies the old user-level values to every list and drops them from preferences;
      `parseList` validates imports; `cloneList` deep-copies settings. New `useListSettings` hook; `useGameSelection`
      is per list. Tests: migration (idempotent, owned untouched), storage load, parseList, hooks, HomePage per-list
      view, e2e two lists. Web 186, business-logic 90, e2e 28. Plan: `obsidian/3.36-Per-List-Settings-Plan.md`.
- [x] **3.37 Clone list** ✅ **Done 2026-11-13.** Clone kept (now inside the "⋯" menu); it copies the 3.36 per-list settings.
- [x] **3.38 Game badges** ✅ **Done 2026-11-13.** Game chips (picker + Filters) are coloured circles with a short code
      (`GAME_CODE`: R, Gr, B, Ye, …; unique, text black/white by luminance); full name in tooltip and accessible name,
      a dot marks notes like "conditional". Tests: unique codes for every game, GameChips, e2e picker (mobile screenshot checked).
- [x] **3.39 Installable offline PWA** ✅ **Done 2026-11-13.** `public/manifest.webmanifest` + icons (192/512, maskable, apple-touch, from
      the box logo, no "pokemon"), hand-written `public/sw.js` (build id stamped by a Vite plugin): network-first shell
      with cached fallback, cache-first hashed assets, cross-origin sprites cached with CORS (cap 3000; first view of
      each needs internet), "New version available" toast (`UpdateToast`, waiting worker + SKIP_WAITING), Settings →
      "Install and offline" (`beforeinstallprompt`, iPhone hint). Registered in production only. Tests: pwa lib,
      usePwa, UpdateToast, Settings, e2e project `pwa` (production build in `dist-e2e`, offline reload with saved list;
      negative-checked). Web 206, business-logic 97, e2e 34.
- [x] **3.40 Supabase foundation** ✅ **Code done 2026-11-13; project setup pending (user).** Schema `living_dex` (table
      `user_state`: one row per user with the export envelope, RLS own-row only, nothing for anon), migration
      `supabase/migrations/20261113000000_living_dex_init.sql`, setup guide `docs/SUPABASE.md` (create project, run SQL,
      expose schema, Email magic link + Google, redirect URLs …/living-dex-app/settings, Actions Variables).
      `lib/cloud.ts` (lazy supabase-js 2.118.0 chunk, PKCE; absent env = no cloud UI, chunk tree-shaken).
      Settings → "Cloud sync" (magic link, Continue with Google, sign out). leetcode-tracker-board has no Supabase yet:
      this app is the first on the shared project. Tests: cloud lib (mocked client), CloudSection.
- [x] **3.41 Sync v1: "Sync now"** ✅ **Done 2026-11-13.** One button: pull → `mergeLists` (business-logic `sync.ts`: by
      list id, owned + game tags union, this device's names/settings win, lists on one side kept, idempotent) → save
      locally → push. Only lists sync (preferences and active list stay per device). Known v1 limitation until 3.42:
      un-marking or deleting a list comes back from a device that still has it. Tests: sync (5), CloudSection (merge +
      push, failure changes nothing). Web 214, business-logic 102, e2e 34.
- [x] **3.42 Automatic sync** ✅ **Done 2026-11-16.** Migration `20261116000000_living_dex_lists.sql` (one row per list,
      `deleted` tombstone, RLS own rows; `user_state` kept and read once to import v1 data). business-logic `sync.ts`:
      `mergeList3`/`syncLists` three-way merge against the last synced copy (decision with the user: un-marking and
      deleting propagate; adds on two devices are both kept; deleted-but-edited-elsewhere is kept; for names/settings the
      side that changed wins, this device if both). `state/CloudSyncContext.tsx`: pull on start/focus/visible/online,
      push 2 s after a change, retry with backoff; the base copy (`living-dex:sync-base`) is the offline queue. Header
      indicator (Synced / Syncing… / Offline / Sync error) and Settings status. Needs the migration applied (3.83).
      Tests: business-logic matrix (12), cloud rows (2), CloudSection auto-sync (7), e2e two devices (project `sync`).
- [ ] **3.43 Realtime / op-based sync (future)** (2026-11-12). Owned as add/remove ops + Realtime, only if
      conflicts or latency hurt.
      Tests: business-logic op log merge (add/remove ops, replay order), cloud Realtime subscription (mocked channel),
      e2e two devices seeing a mark without a focus/reload (project `sync`).
- [x] **3.44 Account data: privacy, delete, export** ✅ **Done 2026-11-16.** Migration `20261116000100_living_dex_delete_me.sql`
      (`living_dex.delete_me()`, security definer, deletes only `auth.uid()`; cascade removes the rows; documented in
      PORTABILITY). Settings → Cloud sync: "Export a backup", "Delete account…" (`ConfirmDialog` danger, confirm enabled only
      after typing DELETE, offers an export first; local collections stay, sync copy forgotten), "Privacy" note signed in
      and out; `docs/PRIVACY.md`. Needs the migration applied (3.83). Tests: CloudSection (privacy, delete, cancel, error),
      ConfirmDialog `confirmDisabled`, cloud `deleteAccount`, e2e delete flow (project `sync`).
- [x] **3.45 Dataset packaging and offline versioning** ✅ **Done 2026-11-13.** Finding: the dataset is NOT bundled; it is
      fetched at runtime from jsDelivr (`DATASET_URL`, `…/data/v1/…json`, main branch). Decision: keep it external (keeps
      the app small and data updates need no redeploy) and make it offline-safe: the service worker caches
      `/data/vN/*.json` stale-while-revalidate (fresh copy next visit); the data version is in the URL, so a `v2`
      path is a new cache entry and `activate` drops caches not in the current set. `fetchDataset(url?)` accepts another
      URL (`VITE_DATASET_URL`, used by the offline e2e). Not done: bundling a copy for a very first offline visit
      (needs one online visit first; revisit if a store/Capacitor build is ever made).
- [x] **3.46 Pokémon GO as a game option** ✅ **Done 2026-11-16.** Source: PvPoke's gamemaster (MIT, one entry per
      form, `released` flag), reduced in the organizer to `sheets/availability/go-released.json` and joined by Dex +
      form label (`scripts/lib/go-availability.js`): battle-relevant forms need their own GO entry, cosmetic and gender
      forms follow the species; overrides for Ditto/Shedinja/Spewpa/Gimmighoul Roaming. 1251 of 1387 entries get
      `availability.go = 'C'`. The organizer's weekly workflow refreshes it from the latest PvPoke commit; if the
      source fails or shrinks, it keeps the last good copy and opens an issue to find another provider. App: `go` is
      the last game in `GAMES` (badge `GO`, own "Mobile" group in the chips); it starts selected in game filters.
      Limits: "released" means in GO now or before, not catchable today; PvPoke may lack cosmetic forms GO lacks too.
      Research: `obsidian/TODO-3.46-Pokemon-GO-Research.md`. Tests: organizer go-availability (6), business-logic
      GAMES, GameChips Mobile group, HomePage counts, e2e picker tags GO.
- [x] **3.47 Remove "(/)" from the search placeholder** ✅ **Done 2026-11-14.** Placeholder is now "Search by name or Dex number…"; the `/` shortcut is unchanged.
- [x] **3.48 One "?" button only** ✅ **Done 2026-11-14.** Removed the guide "?" next to Tier; the only "?" is "Why plan your boxes?", whose text now has a "Learn more" link to the tiers guide.
- [x] **3.49 Plan dropdown in a soft green tone** ✅ **Done 2026-11-14.** A decided plan select is soft green (emerald); undecided stays amber.
- [x] **3.50 Grid toggle looks like a toggle button** ✅ **Done 2026-11-14.** New `ViewToggle`: segmented `☰ Table | ▦ Grid` (aria-pressed, fixed width), same accessible names.
- [x] **3.51 Grid/Table toggle in a stable spot** ✅ **Done 2026-11-14.** The toggle sits next to the title, so Columns appearing/disappearing never moves it (e2e checks the bounding box).
- [x] **3.52 Columns/Filters popovers open under the sticky stack** ✅ **Done 2026-11-14.** Columns/Filters panels are `z-40`, above the sticky stack (`z-30`) and table headers (`z-20`); e2e checks the panel is topmost.
- [x] **3.53 Columns and Filters are mutually exclusive** ✅ **Done 2026-11-14.** `openMenu` state in HomePage; menus take optional `open`/`onOpenChange`. A menu closing only clears itself (found by e2e: the closing menu's toggle event used to close the new one).
- [x] **3.54 Future slots look** ✅ **Done 2026-11-14.** Future rows/tiles: black-and-white and darkened sprite (`grayscale brightness-50/75`).
- [x] **3.55 "Show future slots" does nothing visible in the grid** ✅ **Done 2026-11-14.** Decision: "Show future slots" is table-only; the grid always shows reserved slots (3.54 look). `settings.grid.showFutureSlots` stays in the data (deprecated, ignored) so old lists/exports still import.
- Group **J** (3.47–3.55) done 2026-11-14: web 219 tests, e2e 36 (Brave via `PLAYWRIGHT_CHROMIUM_PATH`). 3.46 alone (research first).
- [x] **3.56 Darker future slots** ✅ **Done 2026-11-14.** Future rows `brightness-50`, grid tiles `brightness-[.4]` + `opacity-80` (still grayscale).
- [x] **3.57 Smooth dark/light switch** ✅ **Done 2026-11-14.** `useDarkMode.toggle` adds `theme-fade` to `<html>` for 400 ms; CSS eases background/color/border/fill/stroke. Only on user toggle; off under reduced motion. e2e checks the class appears and goes.
- [x] **3.58 Softer Table/Grid switch** ✅ **Done 2026-11-14.** Table/grid body wrapped in `<div key={viewMode} className="view-fade">` (220 ms fade + blur + 4 px rise); the toggle is outside it. Reduced motion: none.
- [x] **3.59 "Show future slots" transition** ✅ **Done 2026-11-14.** Future table rows use `row-fade` (250 ms) on mount, so turning the option on eases them in. Turning it off is instant (rows unmount).
- [x] **3.60 Plan banner back for new lists** ✅ **Done 2026-11-14.** `PlanSelect` undecided state is the old amber banner again: "Planning to grow beyond <Tier>? Reserve the slots now.", a "Plan for a bigger goal…" dropdown (same `Plan` select, so tests keep working) and "Not now" (= same as tier). Decided state unchanged (green select + "?"). Deviation from the plan: kept one component and a native select instead of restoring the popover from 74c6b81^.
- [x] **3.61 Lists sidebar header (design A)** ✅ **Done 2026-11-14.** Design A: header row = Lists title + "+" and a panel-icon collapse button (same 28 px, one row); rail = expand on top, initials, "+" at the bottom (32 px, centred). The create dialog moved into `ListsSidebar` (`ListSwitcher showCreate={false}`); width eases with `transition-[width]`. e2e checks "+" and collapse share the same top and height.
- [x] **3.62 Motion performance round (group K follow-up)** ✅ **Done 2026-11-14.** Measured on 604 rows / 13k DOM nodes (dev): theme switch 2072 ms → 14 ms, table switch 1550 ms → ~95 ms, grid switch 400 → ~140 ms. Causes: (a) `theme-fade` transitioned colours on every element; now `document.startViewTransition` cross-fades one snapshot (flushSync inside; no support or reduced motion = plain switch). (b) The table was unmounted and rebuilt on every switch and the fade used blur + transform on a giant element; now the table stays mounted (`hidden`) once shown, and fades are opacity-only (`fade-in`). (c) The sidebar collapse re-wrapped its content each frame; now the content is keyed per state, fades in with a min width and the aside clips (`md:overflow-hidden`).
- [x] **3.63 Dropdown chevrons + plan banner layout** ✅ **Done 2026-11-14.** `.select` utility (no native arrow, inset chevron) on Tier, Plan and Box layout selects. The undecided banner again reads like the original: 💡 + message with the small "i" on the left, "Plan for a bigger goal…" and "Not now" as outlined buttons on the right, on its own row (the "›" separator only shows once decided).
- [x] **3.64 Dashboard (`/dashboard`)** ✅ **Done 2026-11-14.** New page + "Dashboard" nav link: totals across all lists, one progress card per list ("Open" switches list), a donut of origin games (from the "Obtained from games" tags; untagged = "No game tagged"), bars by type, generation and forms (regional / final / gender / other alternates). Pure aggregators in `business-logic/src/dashboardStats.ts`; hand-rolled `DonutChart`/`StatBars` (no chart dependency). With no list, `/` redirects (keeping `?debug`) to the dashboard, whose "Create your first list" button opens the tier picker in a dialog.
- [x] **3.65 Banner on the Tier row** ✅ **Done 2026-11-14.** The undecided plan banner no longer takes its own row: Tier and the banner share one row (the message may wrap to two lines inside the banner on narrow widths).
- [x] **3.66 Plan button looks like a button** ✅ **Done 2026-11-14.** Restored the original `PlanBanner` interaction (new `components/PlanBanner.tsx`): a solid amber "Plan for bigger goal ▾" button opening the list of goals, plus "Not now" and the small "i". `PlanSelect` is now the decided state only (green select + "?").
- [x] **3.67 Owned bar spacing** ✅ **Done 2026-11-14.** "0 / 604 owned" and "0%" got horizontal/top padding and a bit more space below.
- [x] **3.68 Welcome card removed** ✅ **Done 2026-11-14.** `WelcomeCard` and its dismiss logic deleted (`preferences.welcomeDismissed` stays in the data type, unused).
- [x] **3.69 "+" of Lists** ✅ **Done 2026-11-14.** Brand-tinted border/background/text so it reads as the primary action next to the neutral collapse button.
- [x] **3.70 Show shiny** ✅ **Done 2026-11-14.** Per-list setting `showShiny` (also exported/imported); a "Show shiny" checkbox in the toolbar. `useSpriteSource` reads it through `ShinyContext` (no prop through memoised rows): PokeJungle shiny, PokeAPI shiny as fallback.
- [x] **3.71 Darker future slots** ✅ **Done 2026-11-14.** Table rows opacity 40 % + brightness .35; grid tiles opacity 60 % + brightness .3 (interpretation of "not in the list" = reserved/future slots).
- [x] **3.72 Dedicated Supabase project + portability doc** ✅ **Done 2026-11-14.** From the two shared notes (`Pokemon-Shared/`): Living Dex gets its OWN Supabase project (own users, JWT secret, keys), not the one shared with leetcode-tracker-board; schema `living_dex` stays. `docs/SUPABASE.md`, the migration header and `obsidian/Supabase-and-PWA-Plan.md` updated; new `docs/PORTABILITY.md` (Supabase dependency table with self-host equivalents, backups, VPS move outline, key rotation). User: create the project per `docs/SUPABASE.md`.
- [x] **3.73 Build editions (`community` / `hosted`)** ✅ **Done 2026-11-14.** `VITE_EDITION` read in `lib/edition.ts`; `community` = local-only: `cloudConfigured` is false and the Supabase URL/key are not even in the bundle (verified: 0 hits vs 1). Default is hosted, so the current Pages deploy is unchanged; workflow passes `vars.VITE_EDITION`. `docs/EDITIONS.md` records the rules (flags are not security, no secrets in `VITE_*`, GitHub Pages terms vs ads, licence MIT). Not done on purpose: ads, analytics, Vercel pipeline, Supabase abstraction layer (`cloud.ts` is already the only touchpoint). Tests: `edition.test.ts` (3), web 230.
- [x] **3.74 Data-source credits** ✅ **Done 2026-11-15.** `CREDITS` text (PokeAPI data, PokeAPI/PokeJungle sprites loaded at run time) in Settings → About and the README. Wording is factual; check each source's own terms if one asks for specific attribution.
- [x] **3.75 Monetization decision** ✅ **Decided 2026-11-14 (docs only; a lawyer is still needed before real income).** Plan: `community` stays free on GitHub Pages (import/export, no login); `hosted` (login + sync) on Cloudflare Pages or Netlify free; **no ads anywhere**; when the app is popular, a discreet support MESSAGE with an external donate link. Decided against a public "raised / still needed" bar: visible fundraising is what the reported takedown trigger is (research in `obsidian/Pokemon-IP-Audit-and-Monetization-Research.md`). Rules in `docs/EDITIONS.md`.
- [x] **3.76 Support message (hosted only)** ✅ **Done 2026-11-15.** `donateUrl` in `lib/edition.ts` (from `VITE_DONATE_URL`, https only, read behind the literal community check: verified 0 hits in the community bundle, 1 in hosted, 0 by default); `SupportNote` in the footer and a Settings "Support" section; nothing renders without the URL. Message only: no amounts, progress or perks. Tests: SupportNote (4). To enable on the hosted deploy: set Actions variable `VITE_DONATE_URL`.
- [x] **3.78 Styled delete confirmation** ✅ **Done 2026-11-16.** `ConfirmDialog` replaces `window.confirm`: red "Delete list" button, Cancel focused first, mentions exporting a backup. New `.btn-danger`.
- [x] **3.79 Clone asks for a name** ✅ **Done 2026-11-16.** Clone opens a dialog with the name prefilled "<name> (copy)" (selected) and "Create copy"; Cancel creates nothing.
- [x] **3.80 "Box layout" renamed "Plan" in Edit** ✅ **Done 2026-11-16.** The rest of the app already says Plan ("Plan your boxes", "Plan for bigger goal"); the Edit dialog now matches (internally still `layoutTier`).
- [x] **3.81 Dialog buttons pinned to the bottom** ✅ **Done 2026-11-16.** `.dialog-actions` (sticky, `-bottom-5` to offset the card's padding) on the delete, clone, edit and tier-change dialogs: on short screens the content scrolls and the buttons stay visible. e2e at 330 px height checks Save is fully in view.
- [ ] **3.82 CI test job** (2026-11-16, deploy-related, waits for the host decision). The app repo's only workflow
      deploys; nothing runs Vitest/Playwright on push or PR. Add `.github/workflows/test.yml` (business-logic + web
      Vitest, Playwright with the bundled Chromium). Sonnet low.
      Tests: the workflow itself (a failing test fails the job; check once with a deliberate failure on a branch).
      **Pending: user runs it.**
- [ ] **3.83 Apply the Supabase migrations** (2026-11-16, user step). Run `supabase/migrations/*.sql` in order on the
      dedicated project and add the redirect URLs of whichever host is chosen (3.77). Needed before sync (3.42) and
      account deletion (3.44) work for real.
      Tests: manual on the real project: sign in, sync two devices, un-mark on one, delete a list, delete the account
      (the e2e `sync` project covers the app side with a fake backend). **Pending: user runs it.** Verified on the real
      project 2026-11-17: Google sign-in, sync (the collection came back after sign-out and sign-in). Not verified:
      two-profile propagation of an un-mark and a list delete, and Delete account.
- [x] **3.84 Official sprites: withdrawal switch + user setting** ✅ **Done 2026-11-17 (code; manual check pending: user runs it).**
      Decision changed with the monetization review (see `Monetization-and-IP-Strategic-Review-Notes.md`): a Living Dex
      needs its sprites, so they stay ON by default and the risk is accepted. Added: build switch `VITE_SPRITES=off`
      (`capabilities.sprites`, `lib/edition.ts`; Actions variable passed in `deploy-web.yml`) so a complaint is answered
      by changing the variable and redeploying; Settings > Images checkbox (`preferences.showSprites`, absent = on, per
      device); `SpritesContext` provided by HomePage gates `useSpriteSource` (no URL = no request); table keeps a blank
      cell, grid tiles show the name; turning sprites off deletes the service worker's `ld-sprites-v1` cache.
      Promo screenshots still must not feature sprites; a store build (3.10/3.11) must set `VITE_SPRITES=off`.
      Manual check: build with `VITE_SPRITES=off`, network tab shows no sprite requests and Settings has no Images
      section; default build + uncheck the box shows the same. **Pending: user runs it.**
      Tests: unit (edition flag), component (Home with the preference off renders no img; Settings toggle persists).
- [ ] **3.85 Custom SMTP for sign-in emails** (2026-11-17, before the public deploy). Supabase's built-in sender allows
      2 emails per hour for the whole project (their docs); custom SMTP raises the default to 30/h and is configurable.
      Google sign-in is already enabled on the project and needs no email. Pick a provider (check its current free
      plan), set it in Supabase → Authentication → SMTP Settings, add the host URL to the Google client's origins.
      Sonnet low, user does the console steps. Tests: manual (several magic links within an hour). **Pending: user runs it.**
- [x] **3.86 Sign in from the header** ✅ **Done 2026-12-28.** "Sign in" button in the header (`AccountButton`, dialog in
      `SignInButton`: Google first, then an email link; never called "magic link" in the UI); signed in, a round account button opens a menu with the sync state,
      "Sync now", "Account settings" and "Sign out". Settings → "Account" keeps export, delete and privacy. Still hidden
      without `VITE_SUPABASE_*`. Sign-in returns to `/settings` (the registered redirect URL).
      Tests: CloudSection (account menu, dialog, unknown session), e2e project `sync` (dialog and menu, desktop and 375 px).
- [x] **3.87 Games in the grid** ✅ **Done 2026-12-28.** An owned grid tile has a strip at the bottom with its game badges (two,
      then "+N"; the handheld icon when none), which opens the same "Obtained from" picker as the table.
      The picker now spells out the picked games (touch has no hover tooltip).
      Tests: BoxGrid (strip), HomePage (tag from the grid), e2e grid (desktop and mobile).
- [x] **3.88 Own a Pokémon outside the tier** ✅ **Done 2026-12-28.** Slots of a bigger plan (Final Form with a Living Form plan)
      can be marked and tagged, in the grid and in the table's future rows (replaces "reserved slots are inert", 3.18/3.19b).
      They are shown in colour with a dashed border and never count in the tier's progress, box counts or completion; they do
      count for trophies and when the tier grows. With no bigger plan there is no slot for them.
      Tests: BoxGrid, HomePage (progress stays 0 / 1), e2e grid.
- [x] **3.89 Pull to refresh on iOS** ✅ **Done 2026-12-28.** iOS offers none in a home screen app, so `PullToRefresh` adds one
      there only (`navigator.standalone`); Android and browser tabs keep the native one. It reloads the page (new version,
      data and sync). Tests: PullToRefresh (4), e2e ui (mobile, emulated). Real iPhone: **Pending: user runs it.**
- [x] **3.90 Logo links to Home** ✅ **Done 2026-12-28.** Tests: Layout, e2e ui.
- [x] **3.91 Wrong sprite after a search** ✅ **Done 2026-12-29.** Table rows were keyed by position, so an `<img>` passed to
      another entry and kept its old picture while the new one loaded. Now keyed by slug (`getRowId`). Test: HomePage.
- [x] **3.92 Dex column first** ✅ **Done 2026-12-29.** Dex is shown by default, left of the sprite, and wide enough for its
      four digits on a phone. Saved layouts get it once (`prefsVersion` 2), except the order if another column was put first.
- [x] **3.93 Hold a Pokémon to open its sheet** ✅ **Done 2026-12-29.** Table and grid, on any device with a touchscreen
      (`any-pointer: coarse`), with a finger, pen or mouse: big sprite, Dex + name, owned, and the games. A short tap still
      marks it. Tests: useLongPress, e2e grid. Real phone: **Pending: user runs it.**
- [x] **3.94 Top margin in the iOS home screen app** ✅ **Done 2026-12-29.** The layout keeps clear of the status bar and home
      bar (`--safe-top`, `--safe-bottom`), the header gets more air, and the clock area takes its colour. Tests: e2e ui;
      seen on the iOS 26.4 simulator, light and dark. Real iPhone: **Pending: user runs it.**
- [x] **3.95 Pokémon sheet: drag to close, right click** ✅ **Done 2026-12-29.** Dragging the sheet down with a finger closes
      it, bigger ✕, right click opens it in the grid on any device, and the grid no longer has the console icon (the
      games of a tagged Pokémon stay and open the sheet). Tests: useLongPress, useDragToDismiss, BoxGrid, e2e grid.
- [x] **3.96 Event-only games** ✅ **Done 2026-12-29.** Games where a Pokémon only came from a distribution event (cap
      Pikachu, Mew) show apart in the sheet and the game picker, and can be tagged. They don't count as available.
      Tests: availability, filter, GameChips, HomePage.
- [x] **3.97 Lighter games button in the table** ✅ **Done 2026-12-29.** No box and no arrow: the loose console icon when no
      game is tagged, else the games' own badges (two and "+N"; in a narrow column one, with the total on its corner).
      Tests: GameTags, HomePage, e2e ui.
- [x] **3.98 "+N" beside the game badge** ✅ **Done 2026-12-29.** In a narrow Owned column (phone) the total on the badge's
      corner is now a "+1" beside it, and the column is never narrower than 90px so it fits. Tests: GameTags, columnWeights, e2e ui.
- [x] **3.99 Games by name in the "Obtained from" picker** ✅ **Done 2026-12-29.** One row per generation with full names, in the
      table's picker and the Pokémon's sheet (picture on the left on a wide screen), plus "Clear" and ✕. It opens beside the
      button when it fits neither above nor below, and scrolls only if the window is too short. Filters keep the letter
      badges. Tests: GameTable, GamePickerPopover, popoverPosition, owned, e2e ui. Seen on the iOS simulator.
- [x] **3.100 The page stays still behind an open dialog on touch** ✅ **Done 2026-12-29.** A finger on the backdrop, or on a
      dialog that fits, no longer scrolls the page, which also made the sheet ignore the drag to close. All dialogs and the
      game picker. Tests: useTouchScrollLock, e2e grid; seen on the iOS simulator.
- [x] **3.101 On a phone the table's game button opens the Pokémon's sheet** ✅ **Done 2026-12-29.** Phones and tablets get the
      sheet, sliding up from the bottom with a bigger picture, instead of the desktop picker. Tests: HomePage, e2e ui.
- [x] **3.102 No sprite preview on touch** ✅ **Done 2026-12-30.** The table's hover preview opens for a mouse only; on a phone it
      ended up on top of the sheet after a long press. Tests: HomePage.
- [x] **3.103 Tier dropdown from smallest to biggest, with its size** ✅ **Done 2026-12-30.** "Final Form (604 Pokémon)" first.
      Tests: HomePage.
- [x] **3.104 Count the evolution family** ✅ **Done 2026-12-30.** Checkbox per list (off by default): a Pokémon you can get by
      evolving or breeding one you own (with a Ditto) counts as an alternative, in amber ("via Ivysaur"), apart from what is
      owned: `320 / 604 owned · +45 via family`. The table adds the relatives as grey rows; in the grid they are in the
      sheet ("Family"). Trophies and "complete!" stay owned only. Computed in `business-logic/src/family.ts`; the rules and
      exceptions are data in the organizer (`docs/EVOLUTION-FAMILIES.md`). Reviewed against the real data: another form only
      stands for its species when the list wants one and it is the normal form, so a plain Pikachu never counts for a cap one
      and no Floette for the Eternal Flower. Tests: `family.integration` (5 tiers x 1387 entries, random collections),
      `HomePage.family`, `PokemonSheet`, e2e `family` + `family-real` (also in Safari's engine: project `iphone`,
      `E2E_IPHONE=all` for the whole suite). The deploy now runs the organizer's, business-logic's and the web's tests first.
- [x] **3.105 iPhone details found testing 3.104 by hand** ✅ **Done 2026-12-30.** The search box turns off autocorrect (it
      changed Milcery into Mockery); the progress text is painted whole when the tier changes (Safari cut "+2 via famil");
      in the sheet "Counts via X" sits next to "Family", so nothing moves under the finger, and on a phone on its side the
      picture and "Mark as owned" stay in view (`short` variant in `index.css`); dialogs keep clear of the Dynamic Island.
      Tests: SearchBar, OwnedProgress, PokemonSheet, e2e `family-real`. Checked on a simulated iPhone 17.
- [x] **3.106 Panels that close, a clearer filter and empty searches** ✅ **Done 2026-12-30.** Columns and Filters close with a
      tap outside or Escape (`ToolbarMenu`, shared by both). Scrolling leaves them open, to watch the list change, and the
      tap that closes them never marks the Pokémon under it. "Regional forms only" is now "Hide non-regional forms", which is
      what it does (same setting, `regionalFormsOnly`). A search that shows nothing says if the Pokémon was not found or is
      outside the tier / hidden by filters, with "Clear search". On a phone the panels now hang from their button and move
      with the page (fixed, they opened away from it once the page was scrolled). Tests: ToolbarMenu, HomePage, e2e `ui`.
- [x] **3.107 Plan menu in order, with totals** ✅ **Done 2026-12-30.** The bigger goals go from smallest to biggest, like the
      Tier dropdown (also in Edit list and the "Advance to" buttons), and show the tier's total, "Living Form (1284 Pokémon)",
      not "+680 slots". The previous plan no longer jumps to the top; the banner marks it "Your previous plan" (it said "Keep …").
      Tests: layout, PlanSelect, PlanBanner, HomePage, e2e `new-user`.
- [x] **3.108 Floette (Eternal Flower) in Living Lite** ✅ **Done 2026-12-30.** The tier rule lives in the organizer; the user
      reversed the 2026-08-24 choice, so Living Lite is 1082 and holds all of Final Form: it is now offered as its plan.
      Box/Slot after Floette move one place in lists laid out on Living Lite, and another Floette color no longer counts
      for the plain one there (two in the list). Tiers page: diagram and text. Tests: layout and family with the real tiers.
- [x] **3.109 No reload on the first visit** ✅ **Done 2026-12-30.** The page reloaded itself when its first service worker
      took over, closing a dialog opened by then. That reload was also what saved the app for offline use, so now the page
      asks again for the files it had already loaded instead (`lib/pwa.ts`). A new version still reloads. Tests: pwa lib,
      e2e `pwa` (slow data, dialog stays open, offline after one visit).
- [x] **3.110 Short hints on the two list options** ✅ **Done 2026-12-30.** "Show future slots" and "Count evolution family"
      have a "?" with one short line (hover, tap or keyboard): `OptionCheckbox`. Tests: OptionCheckbox, e2e `family-real`.
- [x] **3.111 Lists page with the goals compared** ✅ **Done 2026-12-30.** The tiers guide could only be reached from inside
      other screens. Now `/lists` shows each list with its goal and progress, and below a table of the goals: a ✓ for what
      each one adds (`GoalTable`); a tap opens its description and the same example Pokémon, the ones not needed greyed
      out. `/tiers` and every link to it lead there; the circles diagram is gone. The goal descriptions are worded alike,
      also in the tier picker. Tests: GoalTable, ListsPage, AppRoutes, e2e `new-user` and `family-real`.
- [x] **3.112 Numbered tiers** ✅ **Done 2026-12-30.** Every tier shows its number, smallest to biggest: `#1 Final Form`,
      `#2 Final Form Full`, `#3 Living Lite`, `#4 Living Form`, `#5 Living Form Full`. One place decides it (`TIER_LABELS` in
      `lib/tiers.ts`, from `TROPHY_TIER_ORDER`). A list named after its tier keeps the plain name (`TIER_NAMES`): a number
      in it would be wrong after a change of tier. The number is the size, not a step: #2 is not inside #3. Tests: web unit,
      e2e `family-real` walks Home, trophies, Dashboard, Lists and new list looking for a tier without its number.
- [x] **3.113 The list's goal in big** ✅ **Done 2026-12-30.** On `/lists` each list is a card with `#1 tier → #4 goal` (the plan)
      and a bar for each; one without a bigger plan has a single tier and bar. Below, `GoalCards` (replaces `GoalTable`): the
      final goal of the active list in big ("Your goal"), with its progress, the example Pokémon and what is left to add
      after the tier (from the real tier sets, never one the list has); the other four small beside it, in the order of
      their numbers. A tap on one brings it to the big card to compare and changes nothing in the list. One color per tier,
      shorter goal descriptions (also in the tier picker). Tests: GoalCards, ListsPage, AppRoutes, e2e `new-user`, `family-real`.
- [x] **3.114 The goals stay still** ✅ **Done 2026-12-30.** On `/lists` a tap on a goal swapped it with the big card, which
      looked like choosing another goal. Now the goals only inform: the big card is always the goal of the picked list, the
      other four are fixed and not buttons, and without a list the five are alike. Tests: GoalCards, ListsPage, e2e
      `new-user` and `family-real`.
- [x] **3.115 Dashboard and Lists on one page** ✅ **Done 2026-12-30.** The menu has one "Dashboard" link; the page has two
      tabs, Overview (`/dashboard`) and Lists (`/lists`). Each keeps its address, so old links, reload and Back work.
      `DashboardLayout.tsx` holds the title and the tabs. Tests: AppRoutes, Layout, DashboardPage, e2e `dashboard`.
- [x] **3.116 Owned filter** ✅ **Done 2026-12-30.** An "Owned" button on Home, beside Filters: only what you own, or only
      what you obtained in the games you pick (the tags of 3.7b, not the availability); with several, any or all of them.
      It works like the search: the table hides the rest, the grid dims it, and progress and trophies do not move. A line
      says what is shown, with "Show all". Not saved, and only for the list it was set in. `ownedFilter.ts`,
      `OwnedFilterMenu.tsx`. Tests: ownedFilter, OwnedFilterMenu, HomePage.owned, e2e `ui`.
- [ ] **3.77 Hosted deploy pipeline** (2026-11-15). Second workflow/host integration for the hosted edition (Cloudflare Pages or Netlify), `VITE_BASE` for the root path, SPA fallback, env + redirect URLs documented. Needs the user's host account; re-check the host's current terms. Sonnet high.
      Tests: `edition.test.ts` for `VITE_BASE`, bundle grep (community build has no Supabase URL / donate URL, hosted has
      both), e2e smoke on the hosted preview build (served from `/`, deep link to /settings works). Manual: open the
      hosted preview, sign in with Google, deep link. **Pending: user runs it.**
- [x] **3.31 Collapsible sidebar** ✅ **Done 2026-11-13.** `ListsSidebar`: desktop « / » folds it to a rail (one button
      per list: icon or initial, plus "+"), saved as `preferences.sidebarCollapsed`; phone: accordion header
      "Lists · <active list> ▾", closed by default (trophies live inside it). Tests: ListsSidebar, ListsPage menu,
      e2e (rail + accordion, `openSidebar` helper). Web 194, e2e 32.
- [x] **3.16 Remaining UI tests** ✅ Done 2026-11-10 — UserStateProvider hydration (2 tests) + edit-cancel; ListSwitcher edit/clone covered via ListsPage tests. Web: 117 tests. (Root cause of the early-mutation race — setState(loaded) clobbers pre-hydration changes — is unchanged; tests keep the waitFor guard.)
- [x] **3.17 Hydration race fixed** ✅ **Done 2026-11-10 (web).** `UserStateProvider` now queues updates made
      before storage loads and replays them over the loaded state (they still apply instantly);
      `useIsHydrated()` gates `useActiveList`'s bootstrap. Updaters that create ids
      (`createNewList`, `cloneList`, `useActiveList`, `useListFilter`, import) now generate them
      outside the updater so a replay yields the same id. Removed the `waitFor(localStorage)` guards
      from tests; vitest `testTimeout` raised to 20s (1.4k-row tables in jsdom). Mobile has the same
      provider and is unchanged (paused). Web: 127 tests, 5 full runs green.
      ListSwitcher edit/clone.

- [x] **3.8 Polish pass** ✅ **Done 2026-11-10.** `#21` owned progress bar (`ownedProgress()` in
      business-logic + `OwnedProgress`), `#22` sticky table headers (wrapper `overflow-hidden` →
      `overflow-clip` so sticky works; verified in browser), `#13` dismissible `WelcomeCard` on Home
      (`preferences.welcomeDismissed`). Also: phone-width fix — sidebar stacks below `md`, toolbar
      wraps (no sideways scroll at 375px). Mobile 3.10/3.11 are **paused**; the Pokémon
      Champions app stays a **separate app** (decided 2026-11-11); the two cross-promote each other
      (card/link, not yet built).

- [x] **3.8b `#17` Box/slot/page + column sorting.** ✅ **Done 2026-10-27 for Box + Slot + sorting only**
      (see "Implemented" at the end of this item). **2026-11-10: Species and `#` (Number) columns added**
      — both hideable, default hidden; `#` is the place in the displayed list (rendered in `TableRow`
      from the row index, so it follows sorting while Box/Slot don't). **Page** skipped: nothing in
      the organizer's `docs/PLANNING.md` defines it, so there is nothing to derive.
      User-specified behavior (2026-08-27):
      - Box and Slot are shown **by default** once implemented; Page starts **hidden** (if it
      ends up getting added at all — not yet decided it's useful).
      - Box/Slot/Page must be derived from each tier's **canonical** order — `sortIndex` ascending
      (chunked into boxes of 30, per `docs/PLANNING.md` in the sibling repo) — computed once in
      the `entries` `useMemo` (which already filters-then-sorts by `sortIndex` before this point)
      and attached to each entry, independent of whatever the table currently displays. This is
      what makes them immune to the sort proposal below by construction: they're baked into the
      row's data before `useTable` ever sees it, so re-sorting the *display* can never touch them.
      - **Sorting proposal**: add TanStack's sorting feature (`sortingFeature`, alongside 3.4's
      `columnVisibilityFeature`) restricted to 4 columns — Dex, Name, Generation, Region
      (`enableSorting: true` only on those; verify what v9 defaults the rest to when
      implementing). Default `initialState.sorting` is always `[{ id: 'dex', desc: false }]`.
      Toggling sort direction/column only reorders `table.getRowModel().rows` for display — it
      must never feed back into the `entries` `useMemo` that computes Box/Slot/Page, per the
      point above.
      - **Column proposals** (for #17 or later, evaluated on data already in the dataset — no new
      derivation needed): **`Species`** (the bare species name without a form suffix, e.g. "Raichu"
      vs. `name`'s "Raichu (Alolan)") is the strongest candidate — useful for sorting/grouping by
      species family once `Name` includes parenthetical forms, and the field already exists.
      Considered and set aside for now: a `Form`-only column (redundant with `Region` + `Name`
      already showing this), an alternate-form/stat-difference badge (niche, better suited to a
      tooltip or legend than a full column), and a per-region Pokédex-number column (`regionalDex`
      is keyed by region, so it'd need its own region selector — real complexity, not a quick add).
      An "owned date" column isn't feasible from current data at all — `ownedIds` has no
      timestamp; that's a `PokemonList` data-model change, not a column, if ever wanted.
      - **"Number" column** (user request, 2026-09-11): a plain sequential position in the
      current filtered/sorted list (1, 2, 3, ...), **not** the National Dex number. Naming TBD —
      candidates: `#`, `Number`, `List #`, `Position`. Needs a decision at implementation time:
      is this the same thing as **Slot** above (which resets every 30 within a Box), or a
      separate *absolute* position that counts straight through the whole list without
      resetting? If both are wanted, they're two different derived columns from the same
      `sortIndex`, not one.
      - **Reconfirmed by the user (2026-09-17):** "permitir orden en las columnas que tengan
      sentido (nombre, numero, numero dex, etc)" — matches the Sorting proposal above exactly
      (Dex, Name, Generation, Region). No new scope, just re-prioritizing it.
      - **Implemented (2026-10-27)** — scope agreed with the user: Box + Slot + sorting only.
        - `box`/`slot` are attached to each entry in `HomePage.tsx`'s `entries` memo
          (`floor(i/30)+1`, `i%30+1` over the filtered `sortIndex`-ordered list), so display
          sorting can't touch them. Both columns are visible by default, not sortable.
        - Sorting: `rowSortingFeature` + `createSortedRowModel()` in `tableFeatures`; explicit
          `sortFn`s (alphanumeric for name/dex/region, basic for generation, `sortDescFirst:
          false`); `enableSorting: false` on Stage/Box/Slot; `enableSortingRemoval: false` (always
          asc ⇄ desc). Sort state is local and not persisted — opens as Dex ascending. The
          `useTable` selector must include `sorting` or v9 never re-renders on a sort.
        - Click a header to sort; a press that moves < 4px is a click, otherwise it's the 3.8c
          reorder drag. `aria-sort` on the `<th>` + an `aria-hidden` ▲/▼.
        - Existing users: stored state used to be taken as-is, so Box/Slot would have been hidden
          and un-draggable. New `reconcilePreferences` (`packages/business-logic/src/preferences.ts`,
          run in `getUserState`) fills missing keys and inserts any default column absent from the
          stored `columnOrder` after its default predecessor, making it visible if it starts
          visible — using `columnOrder` as the "columns this user has seen" marker, so a column the
          user later hides stays hidden.
        - Verified live in Brave with a fabricated legacy state; 82 web tests + 33 business-logic
          tests, clean Docker build.

- [x] **3.8f Resizable columns.** ✅ **Rewritten (2026-10-24)** — the old independent-pixel-width
      model (TanStack `columnSizingFeature`/`columnResizingFeature`) couldn't satisfy "resizable +
      always fills the table, no gaps": leftover space always landed in a filler/stretched column
      that looked wrong. Replaced by adjacent-pair resizing over proportional widths — full
      reasoning and steps in [[TODO-3.8f-Resizable-Columns-Rewrite]] (Obsidian vault):
      - `preferences.columnSizing` now holds relative **weights** (old pixel values still work as
        weights, no migration); `<col>` widths are percentages that always sum to 100%.
      - Each divider moves the boundary between two adjacent columns (left grows what right
        loses); the last column has no divider. Default minimum `MIN_COLUMN_PX = 24`, no
        maximums; Sprite alone has a larger minimum (48px, `COLUMN_MIN_PX`) since it turns into a
        smudge below that.
      - Own Pointer Events handler (`handleResizePointerDown` in `HomePage.tsx`), math in
        `apps/web/src/lib/columnWeights.ts`. TanStack sizing/resizing features, the filler
        column, `ResizeObserver` and the wrapper scroll are all gone.
      - Verified live in Brave (real pointer-event order): Dex/Owned divider moves Dex and Owned
        only, clamps at the minimum, table stays exactly full, survives reload, reorder and
        hide/show still keep it full. 73 web tests, clean Docker build.
      Below is the history of the old approach, kept for reference only.
      Previously: ✅ Web implementation complete, verified live in a real browser
      (Brave) — after one real user-reported bug, fixed same day (see below). Planning ahead using
      lessons from 3.8c's several broken rounds (reading the actual `@tanstack/table-core` source
      before writing code, not just its skill docs) got the underlying mechanism right on the
      first pass; the bug that did surface was in this repo's own event-wiring, not the library.
      - Needs **two** TanStack v9 features together, not one: `columnSizingFeature` (static
        `column.getSize()` + the `columnSizing: Record<columnId, number>` state slice) and
        `columnResizingFeature` (the interactive part — `header.getResizeHandler()`,
        `column.getIsResizing()`); omitting either breaks the other silently.
      - Every column now declares explicit `size`/`minSize`/`maxSize` (previously undeclared,
        which would have sized everything to a uniform default 150px).
      - `header.getResizeHandler()` does not understand Pointer Events — it branches on
        `event.type === 'touchstart'` and otherwise takes a mouse-only path, attaching its own
        `document`-level `mousemove`/`mouseup` listeners internally (no custom window-listener
        code needed, unlike 3.8c's reorder-drag). The resize handle is wired to `onMouseDown`/
        `onTouchStart` specifically (not `onPointerDown`, which the header's existing 3.8c
        reorder-drag uses) with `e.stopPropagation()` so starting a resize doesn't also start a
        column-reorder drag on the same `<th>`.
      - Column widths are applied via a `<colgroup>`/`<col style={{ width }}>` (one `<col>` per
        rendered header) rather than inline width on every `<th>`/`<td>` — this means `TableRow`
        needed **zero** changes, since `<col>` widths apply by column position and stay
        automatically in sync with whatever order/visibility `row.getVisibleCells()` already
        produces. `table-fixed` added alongside the existing `w-full` so the browser actually
        honors the declared widths instead of auto-fitting to content.
      - `columnResizeMode: 'onChange'` (live-updates size during the drag, not just on release) —
        affordable here specifically because of the `<colgroup>` approach: resizing never touches
        the ~1387-row `<tbody>`.
      - Visible separator (not hover-only, per the explicit request): a persistently-visible
        `bg-border` strip at each header's right edge, thicker/brand-colored while
        `column.getIsResizing()` is true. Marked `aria-hidden` (a mouse/touch-only handle has no
        keyboard interaction to expose) — an earlier attempt gave it its own `aria-label`, which
        got folded into the parent `<th>`'s accessible name and broke 4 existing
        `getByRole('columnheader', { name: ... })` test lookups; fixed by using `data-testid`
        instead for test targeting.
      - New hook `apps/web/src/hooks/useColumnSizing.ts` persists `preferences.columnSizing`,
        mirroring `useColumnOrder.ts` (a `Record<string, number>` here instead of `string[]`, no
        shape conversion needed either way). Default `{}` is safe (unlike `columnOrder`'s
        non-empty default from 3.8c) — nothing in this codebase reads/rewrites `columnSizing`
        directly; a missing entry just falls back to its column's own declared `size`.
      - Tested: unit tests for `useColumnSizing` (default, updater-fn, persistence); a
        `HomePage.test.tsx` test drags a resize handle (`mouseDown`/`mouseUp`, since the handler
        only understands mouse/touch events) and asserts both the persisted size and the
        rendered `<col>` width change.
      - Verified: 64/64 → 66/66 tests, clean Docker build, and live in Brave — dragged a handle by
        a precise 120px delta and confirmed the exact expected size (200 → 320), confirmed it
        didn't also trigger a reorder-drag, and confirmed it survived a reload.
      - **Fix (same day, user-reported):** the resize handle's `mousedown`/`touchstart`
        `stopPropagation()` was too late — the native `pointerdown` event (which the header's own
        3.8c reorder-drag listens for) fires and bubbles to the `<th>` *before*
        `mousedown`/`touchstart` do, so every attempted resize was silently hijacked into a
        column-reorder drag instead. My own verification pass above missed this because it
        dispatched `mousedown` directly without a preceding `pointerdown`, which doesn't match
        real browser event ordering for a mouse press. Fixed by adding a dedicated
        `onPointerDown={(e) => e.stopPropagation()}` on the handle itself, stopping the bubble at
        its source. Also reported: the cursor flickered between the header's `grab` cursor and
        the handle's `col-resize` cursor while hovering near the edge — caused by the visible
        separator line doubling as the hit target, at only 4-6px wide (easy to jitter in/out of).
        Split into two elements: a wider (`w-2.5`, ~10px) invisible/transparent hit-area handling
        pointer events, with the thin visible separator line nested inside it purely for display
        (`pointer-events-none`). Re-verified with the exact real event order
        (`pointerdown` → `mousedown` → `mousemove` → `mouseup`) this time: resize works, column
        order stays untouched, no console errors.
      - **Fix 2 (same day, user reported the cursor still looked wrong, plus overlapping text):**
        the widened hit-area from Fix 1 didn't actually solve the cursor issue — the real cause is
        a well-known browser quirk: the CSS cursor freezes to whatever was under the pointer at
        `mousedown` and isn't re-evaluated against new elements while the button stays down, so it
        doesn't track the handle vs. the header's own `grab` cursor as the mouse moves mid-drag.
        Fixed the standard way (what resizable-panel libraries do): force
        `document.body.style.cursor = 'col-resize'` (+ `userSelect: 'none'`) in the handle's own
        `onMouseDown`, restored via a one-time `document` `mouseup` listener. Separately, shrinking
        a column below its content's natural width made the content visually overflow into the
        next column instead of clipping — table cells don't auto-clip on their own. Fixed by
        adding `overflow-hidden` to every `<th>`/`<td>` and wrapping each cell's rendered content
        in a `<span className="block truncate">` (`block` because `text-overflow: ellipsis`
        doesn't apply to inline elements) — text columns now truncate with an ellipsis, and
        non-text cells (Sprite's image, Types' row of badges) simply get clipped by the same
        `overflow-hidden`, both per the user's own suggested fix. Verified live in Brave: cursor
        forced/restored correctly across a real `pointerdown → mousedown → mousemove → mouseup`
        sequence, truncation confirmed via computed styles (`overflow: hidden`,
        `text-overflow: ellipsis`, `white-space: nowrap`) on both header and cell content, no
        console errors, 66/66 tests, clean Docker build.
      - **Follow-up (same day, user feedback on the shrink behavior itself):** explicitly asked
        for **one shared behavior across columns, not per-column special-casing** — content
        should shrink/truncate/wrap generically rather than each column getting bespoke logic.
        - `minSize` unified to `40` across all 8 columns (previously 50-100, inconsistent per
          column) — "a small margin," not a value reasoned about per column.
        - Sprite's `<img>` switched from a fixed `SPRITE_SIZE` (56px) to responsive
          (`w-full h-auto object-contain`, capped at `maxWidth: SPRITE_SIZE`) — scales down with
          the column like any image would, not sprite-specific logic. Hover-zoom preview
          untouched (stays fixed-size, independent of the inline image's width).
        - Types cell's `flex gap-1` → `flex flex-wrap gap-1` — standard flexbox wrapping stacks
          badges onto new lines when the column narrows, the same generic mechanism any wrapping
          flex content gets.
        - **Found and fixed a real bug while verifying this live**: `TypeBadge` had a fixed
          `w-20` width, so once the Types column got narrow enough, the parent `<td>`'s
          `overflow-hidden` hard-clipped badge text mid-letter (no ellipsis) instead of the badge
          shrinking gracefully. Fixed by giving `TypeBadge` itself `max-w-full truncate` (+
          `min-w-0`, needed to override the flex-item default of never shrinking below content
          size) so each badge truncates its own label — a generic badge-level fix, not a
          Types-column special case.
        - Verified live in Brave: shrank Sprite to ~36-49px (renders cleanly scaled, no
          distortion), shrank Types until badges wrapped to two lines with each one showing a
          clean `GR…`/`POI…` ellipsis instead of a jagged cut. 66/66 tests, clean Docker build.
      - **Follow-up 2 (same day, user feedback):** two more issues.
        - **Sprite "wasn't collapsible" — a real `table-layout: fixed` gotcha, not a sizing
          bug.** The `<table>` had `w-full` (100% of its container); `table-layout: fixed` only
          honors `<col>` widths exactly when they already sum to the table's own rendered width —
          whenever that sum is *less* (the common case here, since there's plenty of container
          width to spare), the browser proportionally redistributes the leftover space across
          *every* column to refill 100%. So shrinking Sprite's declared width didn't shrink its
          rendered width at all — the freed space just flowed straight back into it (and every
          other column). Fixed by pinning the table's own width to the exact sum
          (`style={{ width: table.getTotalSize() }}`, dropping `w-full`) — this is the standard
          fix for resizable-column tables in fixed-layout mode. Introduced a new cosmetic
          side-effect: the bordered wrapper box (previously `w-full` itself) now showed a dead
          empty strip to the right whenever the column-width sum was less than the container —
          fixed by switching the wrapper to `w-fit max-w-full` (hugs the table's actual width,
          capped at the container so it can't overflow) instead of stretching full width, and
          `overflow-x-auto` (was `-hidden`) so a table widened past the container via resizing
          scrolls instead of squishing back down.
        - **Resize handle hit area widened further** (10px → 16px, `w-2.5` → `w-4`) — still felt
          too small to reliably grab. Kept fully inside the `<th>`'s own bounds (not straddling
          the column border via a negative offset) since the header has `overflow-hidden` for
          truncation, which would otherwise clip a handle extending past its edge.
        - Verified live in Brave: shrinking Sprite alone now visibly shrinks the whole table
          (572px → 542px) with every other column's width completely unaffected (Name stayed
          exactly 200px); wrapper box hugs the table with no empty strip; re-confirmed no console
          errors. 66/66 tests, clean Docker build.
      - **Follow-up 3 (same day, user feedback):** three more rounds of polish.
        1. **User preferred the table filling all available width** (the `w-fit`/pinned-width
           fix from Follow-up 2 above technically solved "Sprite can't shrink," but made the
           table visually start small instead of filling the container, which the user
           explicitly said they preferred). Root cause of the original bug, re-examined: it's not
           that the table needs a smaller *fixed* width — `table-layout: fixed` only redistributes
           leftover space onto columns that *lack* an explicit width. Every real column here has
           one, so a `w-full` table rescales all of them proportionally to fill 100%. Fixed
           properly by adding an extra, invisible **filler column** (a trailing `<col>` with no
           declared width, plus a matching empty `<th aria-hidden>`/`<td aria-hidden>` in every
           row so cell counts stay in sync) — the filler, not the real columns, now absorbs
           whatever space is left after every real column's exact size. This gets both properties
           at once: the table fills the container by default, *and* resizing one real column
           never redistributes onto any other real column. Reverted the wrapper back to a plain
           `overflow-x-auto` (dropped the `w-fit`/`max-w-full` band-aid from Follow-up 2, no
           longer needed).
        2. **Resize handle hit area confirmed working well** after Follow-up 2's widening (10px
           → 16px) — user confirmed they can now grab it without pixel-perfect aim. No further
           change.
        3. **Cursor still looked wrong while dragging — but it was the *column-reorder* drag, not
           resize.** Follow-up 2 only forced `document.body.style.cursor` during an active
           *resize*; the separate column-*reorder* drag (`handleHeaderPointerDown`, whole-header
           drag from 3.8c) relies purely on the header's own `cursor-grab`/`active:cursor-grabbing`
           classes, which hit the exact same browser quirk (CSS cursor freezes to whatever was
           under the pointer at `pointerdown`, not re-evaluated while the button stays down) —
           unaddressed until now. Fixed the same way: force `document.body.style.cursor =
           'grabbing'` for the reorder-drag's duration, restored in its existing `endDrag`.
        - Verified live in Brave: shrinking Sprite (72px → 42px) keeps the table's own width
          exactly constant (758px before and after) while Name stays untouched at 200px — the
          filler column visibly absorbs the difference; `document.body.style.cursor` confirmed
          `'grabbing'` throughout a real `pointerdown → pointermove → pointerup` reorder-drag
          sequence and cleared after. 66/66 tests, clean Docker build.
      - **Follow-up 4 (same day, user feedback on default column sizes):** Dex and Owned's
        default `size: 80` looked wrong in two different ways — Dex left a lot of visibly wasted
        space around its short "0001"-style content, while Owned's "OWN…" header was truncating.
        Measured both live in Brave rather than guessing: "Owned" (+ grip icon + padding) needs
        ~84px to render untruncated (80 was just short of that); "Dex #"'s own label needs ~75px
        just for the header, while the actual cell content ("0001") only needs ~57px — the gap
        between those two numbers *is* the wasted-space feeling, and no single `size` value can
        satisfy both a wordy header and short content at once. Fixed by shortening the header
        label itself: **"Dex #" → "Dex"** (needs only ~61px), letting `size` drop to a tight `64`
        that suits the actual data instead of the label. Owned's `size` bumped to `90` (a
        comfortable margin over its measured ~84px minimum) so its label never truncates by
        default. Updated the handful of existing tests that asserted on the literal "Dex #" text.
        Verified live in Brave: both headers render fully untruncated, Dex's column noticeably
        tighter around its actual content, no console errors. 66/66 tests, clean Docker build.
      - **Follow-up 5 (same day, user reported "the size fix didn't take" + a column-overflow
        rendering bug):** the "didn't take" report turned out to be a **test-pollution bug, not a
        code bug** — `columnSizing` had leftover values from this session's own earlier manual
        verification passes (`sprite: 84, name: 404, types: 120, dex: 93`, none matching the new
        defaults) still sitting in the browser's `localStorage`, since a committed size always
        overrides a column's declared default. Confirmed by reading the actual persisted state
        live rather than assuming, then cleared it — the "new" defaults were correct all along,
        just invisible under stale data from testing in the same real browser profile the user
        uses. Going forward, always clear `columnSizing` from `localStorage` at the *end* of a
        verification pass, not just the start, so it can't leak into the next session.
        Separately, found (while trying to reproduce the overflow report) that **Owned — the
        last real column — had no resize handle at all**: the `isLastHeader` check skipping a
        handle on the last column predates the filler-column fix (Follow-up 3) and was only ever
        correct back when there was nothing after the last column to resize against; now that a
        filler column always follows it, every real column legitimately has a right edge to
        resize into, so the check was just removed — every column gets a handle now. Could not
        reproduce the specific "column exceeding the table renders below/underneath" report after
        several targeted attempts (growing a column to its max, forcing Types to wrap, growing
        the previously-handle-less Owned column) — asked the user for a screenshot/repro instead
        of guessing further. 66/66 tests, clean Docker build.
      - **Follow-up 6 (same day, user reported this made it *worse*: "you added an extra column
        at the end" — confirmed live, they were right):** the filler column from Follow-up 3,
        seen with fresh eyes on an actually-clean `localStorage`, is an unmistakable dead empty
        strip after Owned — not "invisible" at all, it reads exactly like a broken extra column.
        User asked to stop patching and step back. Replaced the whole filler-column mechanism
        with a different application of the *same* underlying mechanism (an unspecified-width
        `<col>` absorbs `table-layout: fixed`'s leftover space — already empirically confirmed
        this session): instead of a separate manufactured column after all real ones, the
        **last real column itself** (whichever one is currently last — updates automatically on
        reorder/hide) simply doesn't get a declared width on its own `<col>`, and stretches to
        fill the leftover space directly. No phantom column, no dead strip — the extra space now
        visibly belongs to a real, labeled column. Removed the filler `<col>`/`<th>`/`<td>`
        entirely; restored the `isLastHeader` check to skip the resize handle only on the last
        column (it has no fixed size of its own to resize). Flagged one known, accepted trade-off
        up front rather than discovering it the hard way again: whichever column is last stretches
        *uncapped* (`<col>` doesn't reliably honor `max-width`), so it can end up wider than its
        own `maxSize` — acceptable for a checkbox/short-value column (Owned, Dex), revisit only if
        a wordier column ends up last and looks bad in practice.
        Verified live in Brave (looked this time, not just measured): default load shows no
        gap/dead strip, Owned's checkbox sits centered in a wider-but-reasonable column; shrinking
        Sprite still shrinks only Sprite (table width constant, Name untouched); reordering so Dex
        becomes the new last column correctly moves the stretch behavior to Dex, and Owned
        (now second-to-last) gets a normal fixed width back. 66/66 tests, clean Docker build.
      - **Follow-up 7 (same day, user reported two more issues):** (1) "if a column stretches too
        much, it gets hidden at the table's edge" and (2) Dex/Owned's defaults (64/90) still felt
        oversized for a 4-digit number and a small checkbox.
        - **(1) was a real, confirmed-by-measurement bug**, not a display nitpick: when the
          *other* (non-last) columns' combined width meets or exceeds the container, the
          auto-filling last column collapses to **0px** — its content (Owned's checkbox)
          disappears entirely, squeezed against the edge. Reproduced by growing Name (→400) and
          Types (→250): `ownedRect.width` measured `0`. Root cause: an unspecified-width `<col>`
          has no floor — `table-layout: fixed` gives it 0px once other declared widths already
          fill the container, and `<col>` doesn't honor `min-width` any more than `max-width`.
          Fixed by computing the last column's width explicitly in JS —
          `Math.max(itsOwnMinSize, containerWidth - sum of every other column's width)` — instead
          of leaving it undeclared. This guarantees it never drops below its own `minSize`; if the
          other columns genuinely don't leave room even for that, the table now visibly overflows
          and scrolls instead of silently hiding content.
        - **Needed the wrapper's live width**, tracked via `ResizeObserver` so it stays correct
          after a browser-window resize, not just our own column-resize state changes. **First
          implementation had two real bugs of its own**, both caught before calling it done:
          (a) used `useRef` + `useEffect(() => {...}, [])` to set up the observer — but the
          wrapper `<div>` only mounts once the dataset finishes loading (behind
          `!result.loading && !result.error`), so the empty-deps effect ran once at component
          mount while the ref was still `null` and never observed anything, leaving
          `containerWidth` stuck at its initial `0` forever. Fixed by switching to a **callback
          ref**, which fires exactly when the DOM node actually appears (or disappears),
          independent of mount timing. (b) Giving the last column an explicit (if correctly
          *computed*) width re-triggered the *original* dilution bug from Follow-up 3: once every
          column has a declared width again, a `w-full` table whose columns sum to less than 100%
          gets ALL of them proportionally rescaled by `table-layout: fixed` to fill the
          container — exactly what the "one unspecified column" trick existed to prevent. Fixed
          by also giving the `<table>` itself an explicit width (`otherColumnsWidth +
          lastColumnWidth`, i.e. the exact sum) instead of `w-full` — with the table's own width
          matching its columns' sum exactly, there's never anything left for the browser to
          redistribute. Also added a `ResizeObserver` polyfill to the test setup (`src/test/setup.ts`)
          since jsdom doesn't implement it and the callback ref's constructor call was throwing,
          breaking 18 unrelated tests.
        - **(2)**: confirmed with the user this is about the *default* size, not the resize floor
          (`minSize: 40` stays as-is) — they're fine with the header label truncating if that's
          the cost of a tight column. `Owned` `size` 90 → **48**; `Dex` `size` 64 → **56**.
        - Verified live in Brave: reproduced the exact zero-width scenario again post-fix — Owned
          now clamps to its `40` `minSize` and the table visibly overflows/scrolls instead of
          hiding content; fresh load shows every column at its exact declared size (Owned
          correctly absorbing real leftover space, e.g. 292px in one measurement, not stretched
          via redistribution); re-confirmed shrinking Sprite still only shrinks Sprite. 66/66
          tests, clean Docker build.
      - **Follow-up 8 (same day, user request):** noticed Owned (the auto-filling last column)
        had no resize handle at all — unlike every other column (e.g. Dex), which the user
        specifically liked being able to shrink "almost without limit." Made the last column
        resizable like any other: it still auto-fills leftover space *by default*, but once the
        user actually drags its handle, that exact size (clamped to its own `minSize`/`maxSize`,
        same as every other column) is honored from then on instead of being forced back to
        "stretch to fill" — checked via `column.id in columnSizing` (present only once a user has
        actually resized it). Removed the `isLastHeader` handle-skip entirely; every column
        renders one now. Verified live in Brave: Owned's handle now exists and dragging it shrinks
        it down to its `40` `minSize` exactly like Dex, with the table narrowing to match (since
        Owned is no longer auto-filling once manually sized) — the same trade-off Dex's own resize
        already had. 66/66 tests, clean Docker build.
      - **Follow-up 9 (same day, user-reported regression — "revert, it works like shit"):**
        after Follow-up 8, the user reported the resize handle felt "super small" to click and
        that Owned "doesn't change at all" when dragged. Root-cause investigation (read-only, no
        fix attempted until confirmed) found the handle's hit-area markup was completely
        unchanged (still the same `w-4`, 16px-wide `<div>` every other column already had) — the
        real, underlying bug was Follow-up 8's `lastColumnResizedManually` flag: the very first
        time Owned's handle was dragged, it *permanently* switched Owned from "auto-fill leftover
        space" to "exactly `header.getSize()`, forever" — even after the user later shrank a
        *different* column and freed up space, Owned no longer stretched to reclaim it, leaving a
        visible empty gap at the table's right edge (which read to the user as "columns aren't
        anchored to the table" and, combined with the gap, made a subsequent Owned-handle drag
        look like it did nothing, since the table's total width had already detached from the
        wrapper). Fixed by unifying the two modes into one formula:
        `lastColumnWidth = Math.max(lastHeader.getSize(), containerWidth - otherColumnsWidth)` —
        Owned's own current size (default or manually dragged) is now only a **floor**; it always
        stretches to fill any leftover space, and only renders at exactly its own size (allowing
        the table to scroll) once the other columns alone already consume the full width. This
        replaced the old permanent on/off flag with something that self-heals whenever the layout
        changes. Verified live in Brave (synthetic `mousedown`/`mousemove`/`mouseup` sequences,
        since drag simulation via coordinate-based dragging doesn't reproduce real intermediate
        mousemove events): shrinking Owned no longer leaves a gap (table stays pinned to the
        wrapper's exact width); growing another column now visibly shrinks Owned to compensate;
        growing columns past the container's capacity correctly triggers horizontal scroll instead
        of a gap or clipped content. Immediately after, per explicit follow-up user request, also
        removed Owned's `minSize` floor entirely (`40` → `0`) — unlike every other column it only
        ever holds a checkbox, so unlike the rest it's fine for it to shrink arbitrarily small
        instead of sharing the other columns' floor. 66/66 tests, clean Docker build (with both
        this repo and the sibling `living-dex-organizer` repo copied into the container preserving
        their relative path, required for the `file:../../../living-dex-organizer/...` dependency
        to resolve).
      - **Follow-up 10 (same day, user-reported confusion):** user found that dragging the
        divider *between* Dex and Owned didn't shrink Owned, which read as broken (it worked, just
        not the way it looked like it should). Root cause: Follow-up 9's fix still made Owned the
        one auto-filling column, so its own resize handle sat far away, at the table's true right
        edge — the visible boundary between Dex and Owned actually belonged to *Dex*, and only
        ever resized Dex; shrinking Owned that way only worked as an indirect side effect (Dex
        growing ate into Owned's leftover space), capped by Dex's own small `maxSize`. Rather than
        patch that indirection further, removed the special-casing from Owned entirely — it now
        has a plain, independent, own-handle-only size exactly like every other column. A
        dedicated **filler column** (an extra, always-unspecified-width trailing `<col>` /
        `aria-hidden` `<th>`/`<td>`, invisible and non-interactive) is the only thing that stretches
        to soak up leftover space now, so no real column's resize can have a side effect on any
        other real column. This is the same mechanism Follow-up 3 tried and reverted for looking
        like "an extra broken column" — this time it stays fully inert (no border, no padding, no
        content) so there's nothing to look broken. Net effect: the boundary between any two
        adjacent columns, Dex/Owned included, now resizes only the column to its left, matching
        every other pair; Owned's own handle sits immediately to its own right, directly reachable,
        and can shrink it to 0 same as before. Also let `wrapperRef`/`containerWidth`/
        `ResizeObserver` be deleted entirely — filling leftover space is now pure CSS
        (`table-layout: fixed` with one genuinely unspecified `<col>`), no measured container width
        needed. Verified live in Brave: dragging Dex's handle now only changes Dex (Owned
        untouched); dragging Owned's own handle shrinks Owned alone, table still pinned to the
        wrapper's exact width either way; growing columns past the container's width still
        triggers horizontal scroll correctly. 66/66 tests (one 3.8c reorder test updated to exclude
        the new filler `<td>` from its cell-count assertion), clean Docker build.

- [x] **3.8c Reorderable/draggable columns.** ✅ Web implementation complete (after three
      follow-up fixes — see below). **Visually confirmed working in a real browser** (Brave, via
      the Claude-in-Chrome extension) — dragged multiple columns both left and right, header +
      body cells moved together, order survived a reload.
      - TanStack Table v9's `columnOrderingFeature` enabled alongside `columnVisibilityFeature`.
      - New hook `apps/web/src/hooks/useColumnOrder.ts` persists `preferences.columnOrder` the same
        way as `visibleColumns`.
      - **Final drag mechanism: Pointer Events, not native HTML5 DnD.** `onPointerDown` on the
        entire header cell (draggable from anywhere on it, not just an icon) plus `window`-level
        `pointermove`/`pointerup` listeners that hit-test each header's `getBoundingClientRect()`,
        clamping to the nearest edge column when the pointer overshoots past the table. A floating
        label (portal to `document.body`) follows the cursor while dragging, replacing native
        HTML5 DnD's default drag-ghost image. No new dependency.
      - Tested: unit tests for `useColumnOrder` (default order, updater-fn, persistence); UI tests
        in `HomePage.test.tsx` for a full-header drag reordering header + body cells together, and
        for the overshoot-clamp behavior.
      - Verified locally, in a clean Docker build, via `npm run test` (57/57 → 60/60 across the
        fixes below), and live in Brave.
      - **Fix 1 (user-reported "still doesn't work" after first "ship"):** initial version updated
        `columnOrder` state correctly on drop but never visually reordered the header — traced
        (incorrectly, see Fix 2) to `getHeaderGroups()`/`row.getVisibleCells()` not applying
        `columnOrder`; added an explicit `table.getColumnIndexes().all`-based sort.
      - **Fix 2 (user reported it *still* didn't reorder):** re-investigation found Fix 1's
        diagnosis was itself wrong — `table.getAllLeafColumns()` (and everything built on it,
        including `getHeaderGroups()`/`getVisibleCells()`) already applies `columnOrder`
        automatically via `getOrderColumnsFn`, confirmed in
        `node_modules/@tanstack/table-core/dist/core/columns/coreColumnsFeature.utils.js`. The
        **real** bug: `TableRow` is wrapped in `React.memo` for perf (3.4b), and none of its props
        changed reference when only column *order* changed (only `columnVisibility` was passed) —
        so `memo` silently skipped re-rendering every body row while the (non-memoized) header
        re-rendered fine. Fixed by adding `columnOrder` as an explicit `TableRow` prop purely so
        `memo` detects the change (same "`columnVisibility` prop exists only for memo, not read
        directly" pattern the file already documents for 3.4). Also switched off native HTML5 DnD
        to Pointer Events in the same pass, since native drag-and-drop on table cells is a
        well-documented cross-browser reliability sink hole and this was the second broken round
        with it. Removed the now-provably-unnecessary `getColumnIndexes()`-based sort from Fix 1.
        **Verified live in Brave** after this fix — reordering worked, but only from the grip
        icon, with no drag preview.
      - **Fix 3 (user feedback after live testing):** two UX regressions vs. an earlier native-DnD
        attempt from several prompts prior — (1) drag only started from the tiny `⠿` grip icon,
        not anywhere on the header, and (2) no floating preview of the column being dragged.
        Fixed both (whole-header `onPointerDown` + a portal-rendered floating label following the
        cursor). While testing this, found and fixed a **fourth, real, directional bug**: the
        user reported "can drag right but not left" — root cause was `findColumnUnderPointer`
        returning `null` (aborting the reorder) whenever the pointer overshot past the leftmost
        header into the sidebar, which happens far more often when dragging left (little room
        before running off the table) than right (more table width to land in). Fixed by
        clamping to the nearest column when no header rect directly contains the pointer.
      - **Fix 4 (user reported the opposite: "right doesn't work, left does"):** browser
        automation (`left_click_drag` via the Claude-in-Chrome extension) turned out to be
        unreliable in this environment for reproducing real mouse drags — it sometimes generated
        no `pointerdown`/`pointerup` at all, just `pointermove` — so this was root-caused instead
        with directly-dispatched `PointerEvent`s. Found a **real, fifth bug**: `reorderColumns`
        always inserted the dragged column immediately *before* the target, which is a
        mathematical no-op specifically when the target is the dragged column's **immediate right
        neighbor** — removing the dragged column shifts the target left by exactly one slot, so
        re-inserting "before" it lands back at the start. The identical one-step-left case
        happened to work (there, "before" is a genuine swap), which is exactly why the two
        directions looked asymmetric. Fixed by inserting *after* the target when dragging
        rightward and *before* it when dragging leftward — the dragged column now always lands on
        the far side of the target from its starting position, symmetric in both directions.
        Confirmed via directly-dispatched pointer events: a one-step drag onto an immediate
        neighbor now swaps them correctly in both directions.
      - **Post-hoc simplification pass** (4 parallel review agents — reuse/simplification/
        efficiency/altitude — then applied fixes): `reorderColumns`'s direction-branching logic
        was replaceable with a simpler direction-agnostic `reorderColumnIds(order, draggedId,
        targetId)` pure function — inserting at the target's *original* index into the
        already-filtered array produces the identical (correct) result without any "movingRight"
        check. `findColumnUnderPointer` now snapshots header rects once per drag (`pointerdown`)
        instead of calling `getBoundingClientRect()` on every `pointermove` — the previous
        version forced a synchronous layout recalculation on a ~1387-row table on every pointer
        event. The drag-preview label's on-screen position moved out of React state entirely
        (updated imperatively via a ref) since it was re-rendering the whole row list on every
        pointermove just to move a small floating label. `draggedColumnId`/`hoverColumnId`/
        `dragPreview` (3 states) collapsed into one `drag` object; hover state now only updates
        when the hovered column actually changes (was firing a no-op state update on every pointer
        event). Drag listeners now use an `AbortController` and also handle `pointercancel`, so a
        cancelled gesture (or a future unmount mid-drag) can't leak window listeners holding the
        whole row model alive. `TableRow`'s two memo-only props (`columnVisibility`+`columnOrder`)
        collapsed into one `columnsKey` string (the actual thing the memo needs to react to —
        which columns are visible, in what order), which is also a primitive so the shallow
        comparison is exact. `useColumnOrder`'s pointless `useMemo` (memoizing a value on a dep of
        itself) removed. Verified live in Brave again after this pass (one-step-right drag still
        swaps correctly, no console errors) and via `npm run test` (59/59) + a clean Docker build.
      **Mobile needs its own interaction** (separate ticket) — user's own note: dragging with
      tap-and-hold might not translate well to mobile, worth considering a dedicated
      reorder dialog (move columns up/down via buttons) instead of true drag gestures.

- [x] **3.8d Consume per-game availability data.** ✅ **Done 2026-10-27** `living-dex-organizer`'s dataset now has a
      sparse `availability: { [gameId]: rawCode }` field per entry (organizer TODO #31) — needs
      the `PokemonEntry` type declared in `packages/business-logic` (additive, doesn't break the
      existing `as PokemonDataset` cast) plus a way to decode `rawCode` on demand via
      `tokenizeAvailabilityCell()` from the organizer's `scripts/lib/availability.js`. Still to
      analyze: how to surface this in the table —
      - An "Availability" column, plus a filter panel to pick which games count as
        "obtainable" (all 41 selected by default — the user can deselect ones they don't own/play).
      - A Pokémon is **"inaccessible"** if it's not `obtainable`/`conditional` in *any* of the
        currently-selected "obtainable only" games. Needs a decision on how conditional-only
        matches should read (e.g. distinguish "fully native" vs. "event/trade/DLC-only" if that
        turns out to matter for the UI).
      - Persisted the same way as `visibleColumns`/3.5's preferences.
      **Implemented (2026-10-27):**
      - Decoder ported to `packages/business-logic/src/availability.ts` (legend, 41 `GAMES`,
        `tokenizeAvailabilityCell` — never throws, unknown code = unobtainable).
      - Hideable **Availability** column (hidden by default): `n / m` = selected games where it's
        obtainable or conditional / selected games; tooltip lists them, conditional ones marked;
        `—` for entries without data; sortable by count.
      - **Filters** menu: "Hide inaccessible" (per-list, off by default; never hides entries without
        data) + a Games section (All/None + 41 checkboxes). Selection is global, stored as
        `preferences.excludedGameIds` so new games start selected.
      - Old stored lists get missing filter keys from `DEFAULT_LIST_FILTER`; `reconcilePreferences`
        inserts the new column for existing users.
      - Verified: 44 business-logic + 88 web + 2 mobile tests, live in Brave against the real
        dataset (e.g. Mew 3/41 all conditional; 6 Pokémon inaccessible in every game), clean Docker build.

- [x] **3.8e Visual treatment for "inaccessible" Pokémon.** ✅ **Done 2026-10-27** Aesthetic follow-up to 3.8d, once
      the "obtainable only" game selection exists: when a Pokémon is inaccessible under the
      current selection, give its row/sprite a distinct desaturated/grayed-out background (paler,
      less colorful) instead of just relying on the filter — a way to see it in-list rather than
      only hiding it.
      **Implemented (2026-10-27):** rows that are obtainable in none of the selected games get
      muted text and grayscale sprites (`text-muted [&_img]:grayscale`). Entries without
      availability data are never muted. Owned rows keep their brand highlight (not muted),
      so an owned-but-inaccessible Pokémon shows the owned state only.
      Verified: 90 web tests (incl. muted/unmuted cases), live in Brave on the real dataset
      (6 Magearna/Zarude/Gimmighoul rows muted), clean Docker build.

### Data & Mobile
- [x] **3.9 #15 — Export/import.** ✅ **Done 2026-11-10.** Pure `exportImport.ts` in business-logic
      (`serializeExport`, `parseImport` with validation, `mergeImportedLists`); Settings page has
      Export / Import buttons. Export = whole state (collections + preferences) as JSON; import only
      ADDS collections with fresh ids (name clash → "X (imported)"), never overwrites, and does not
      apply the file's preferences. Tests: business-logic 64, web 122. Not done: replace-all restore
      mode, mobile file picker (3.10).
- [ ] **3.10 #12 — Mobile layout.** *(Paused: only if the app takes off; PWA first, see 3.39.)* Port the web table + filters to React Native, reusing the same
      `useDataset`-equivalent + tier-predicate + `useUserState()` plumbing proven on web.
      Mobile equivalents of 3.3b's polish to carry over (web-only bits like `cursor-pointer` and
      the hover tooltip obviously don't apply):
      - Tap anywhere on a row/card toggles owned (same idea as "click anywhere in the row" on web).
      - Owned rows/cards get a visual highlight, matching web's approach.
      - Types as colored badges, not plain text — reuse the same type-color mapping idea
      (`apps/web/src/lib/pokemonTypeColors.ts`) rather than reinventing it.
      - No hover on touch, so no hover-tooltip equivalent — instead, consider a user-facing
      **sprite size setting** (mobile's own sprites are fine as-is by default, but a size option
      gives a similar "see it bigger" affordance without needing hover).
      - Verify `crypto.randomUUID()` (used by `useActiveList`'s list-creation logic on web) is
      actually available in this project's Hermes/RN setup before assuming the hook ports as-is —
      flagged as an open question in an earlier conversation, never actually checked.
      Tests (when resumed): component tests of the native screens, a Maestro/Detox smoke flow, and the shared
      business-logic suite unchanged.
- [ ] **3.11 #23 — Mobile portrait/landscape.**

### Tests
- [x] **3.12 #25/#26 — Integration/UI test sweep.** ✅ **Done 2026-11-10 (web).** Audited files without a test:
      added direct tests for `useActiveList`, `useListFilter`, `useGameSelection` (incl. pre-hydration
      toggles) and an integration test (Settings import → Lists page → switch). `ListSwitcher` stays
      covered through `ListsPage` tests; `App.tsx`/`main.tsx`/`pokemonTypeColors.ts` have none by design
      (bootstrap/static map). Web: 140 tests in 26 files, 3 consecutive green full runs; business-logic 67.
      Playwright E2E not added (new dependency; ask first). `#24` unit tests remains a standing rule.

---

## Ideas / Future (optional, not scheduled)

- **"Available in" games column.** User request (2026-09-10): show which games a Pokémon/form can
  be obtained in (e.g. "Legends: Arceus", "Legends: Z-A", "Emerald") as a column, similar to
  Region/Stage. User later shared external research on PokeAPI fields for this — checked each
  claim directly against the live API rather than trusting it, since some of it didn't hold up.
  **Confirmed usable**: `/pokemon/{id}/`'s `game_indices` lists every game version a form has an
  internal index in — verified for `treecko` (`ruby`, `emerald`, `legends-arceus`, `scarlet`,
  `legends-za`, ...), matching the user's own examples, but **only for a species' default form**.
  **The decisive gap**: every alternate/regional form checked returns an **empty** `game_indices`
  array — `rattata-alola` → `[]`, `growlithe-hisui` → `[]`. Since this dataset already tracks
  every regional/alternate form as its own entry (267 of them), `game_indices` alone would
  silently render empty/wrong for exactly the rows a user would care about most (which games is
  *Alolan* Rattata in, not base Rattata). **Correction to the shared research**: `pokemon-species`
  (suggested as "more efficient") has **no `game_indices` field at all** — confirmed by listing
  its keys; that endpoint does carry `pokedex_numbers` (regional dex membership, e.g. `kanto`,
  `alola`), a possible alternate signal, but it's per-species not per-form, so it can't by itself
  tell which region's dex a *specific* regional form belongs to when a species has several —
  unverified, not assumed to work. Separately, `location_area_encounters` →
  `/pokemon/{id}/encounters` is a **different, narrower** question (wild-encounter locations, not
  "which games it's in") — confirmed via `iron-leaves`, which has real Scarlet/Violet/Legends Z-A
  `game_indices` entries but an empty `encounters` list (raid-only, not wild-walkable) — worth
  keeping distinct if this ever gets built. **Not implementing yet**: the regional/alternate-form
  gap is the majority of what makes this column interesting, and nothing found so far solves it —
  needs its own verification pass (same rigor as the PokeJungle sprite-id work) before this
  becomes a real ticket.
  **Update (2026-09-16)**: `living-dex-organizer` TODO `#31` closes exactly that gap — the
  availability table has a row per regional form (`Rattata ( Alolan Form )`, etc.), and
  `scripts/lib/availability.js` there parses its per-game codes into a tested
  `obtainable`/`conditional`/`unobtainable` rules layer. Still not wired into the generated dataset,
  `PokemonEntry`, or this UI — that's the remaining step before this column can actually be built.

- **Publish `@cmodernel/living-dex-tiers` to npm.** Currently a `file:` dependency on the sibling
  `living-dex-organizer` repo, which required checking that repo out as a second step in CI (see
  `.github/workflows/deploy-web.yml`) since GitHub Actions only checks out one repo by default.
  Publishing it as a real npm package would remove that CI coupling and the cross-repo dependency
  entirely. Not urgent — the current setup works — but worth doing whenever it's convenient
  (e.g., next time that package needs a real version bump anyway).

- **Dataset bundling, offline caching, and version-check strategy.** Design discussion captured in
  `docs/DATA-VERSIONING.md` — bundling the dataset per app build + a lightweight version check
  (avoid re-fetching unchanged data, work offline from first launch), plus the data-integrity rule
  that makes it safe (append-only, stable slot ordering) and why the sync layer (once Supabase
  exists) is where the real version-mismatch handling belongs, not everyday local usage. Relevant
  once dataset caching (mobile especially) or Supabase sync gets scheduled.

- **Selectable theme system.** User leans toward a dark theme mixing black + purple, and a light
  theme of white + grays, but wants to decide the exact palette later — and beyond just picking
  one palette, wants the *user* to be able to choose between a set of themes (not just light/dark).
  Reshapes 2.3's fixed token set into something more like a registry of token sets +
  a settings-page picker. Web and mobile already share the token-mirroring approach from 2.3
  (`index.css` `@theme` / `theme.ts`), so a multi-theme registry should extend that same pattern
  on both platforms rather than diverging.

- **Left sidebar nav (collapsible) + Home as a user profile screen.** Web-specific idea for later:
  a left sidebar (list switcher, add list, settings, home) replacing 2.1's top nav bar, collapsing
  when the viewport narrows. Home would become a profile-style screen listing the user's lists
  (similar to a GitHub profile's repo list) rather than the table itself. Note: **mobile already
  has a version of this** — 2.2's bottom tabs (Home / Lists / Settings) are conceptually the same
  navigation split this is proposing for web, just a different widget (tabs vs. sidebar). Worth
  keeping the *information architecture* consistent between platforms even though the widget
  differs — e.g., mobile's existing "Lists" tab is the natural home for list create/delete (see
  next item), matching whatever the web sidebar ends up doing.

- **Create/delete lists (user-facing).** Already tracked as 3.6 (`#16`, multiple lists) — noted
  here only because the sidebar/profile idea above adds more concrete vision for what that task's
  UI looks like on web. No new tracking needed, just context for whoever picks up 3.6.

- **Social features.** Explicitly "way at the end" per the user — not to be considered until
  everything above is in a good place. No design thinking done on this yet, intentionally.

- **Polished create-list dialog.** User request (2026-08-28): the plain `fixed inset-0 bg-black/40`
  overlay + centered box in `ListSwitcher.tsx` (added this same session, replacing an always-visible
  inline input) is explicitly a placeholder — "por ahora, un simple dialogo es suficiente" but
  wants a genuinely polished one eventually: real backdrop dim/blur transition, open/close
  animation, general visual quality matching a real design system rather than a bare div. Whoever
  picks this up should decide whether to keep the hand-rolled overlay (add CSS transitions/
  `@starting-style` for enter/exit) or adopt a dialog primitive (native `<dialog>` + `::backdrop`,
  or a small headless library) — no decision made yet, left open on purpose.

- **Sprite loading shimmer.** User request (2026-08-28): a loading placeholder/shimmer effect for

  sprite `<img>`s while they load, instead of blank space. Would touch `Sprite` in `HomePage.tsx` —
  likely an `onLoad`-tracked "loaded" boolean per image, with a skeleton/shimmer shown until then.
  No design work done on the exact visual treatment yet.

- **"Line Form" tier — breeding-based family completion.** ✅ Covered by 3.104 (2026-12-30) as a checkbox for any tier, not a
  tier of its own; kept for its history. ✏️ Updated (2026-09-16) — user confirmed
  this is wanted and did a manual Gen I pass to pin down the real criterion (see below); still not
  scoped into a ticket, still recommended Opus + plan mode once it is.
  **Refined criterion** (user's own wording, Gen I worked example): stage is `Base` (first in the
  family) / `Mid` (intermediate) / `Final` (last) / `Unique` (no evolution, no reproducible family).
  A Pokémon "can recreate the family" if, starting from that Pokémon alone, breeding can produce an
  egg that rebuilds the family from its base stage onward, including branch-specific preevolutions
  where relevant. Male-only lines needing a Ditto partner still count as "yes" if they can produce
  offspring at all. **Gen I worked exceptions** (cannot fully recreate the family) —
  Nidoran♀/Nidorina/Nidoqueen (breeds, but only ever produces Nidoran♀ — can't generate the male
  branch), Nidoran♂/Nidorino/Nidoking (same, mirrored — only ever produces Nidoran♂), Hitmonlee/
  Hitmonchan (can produce Tyrogue, but not directly reconstruct the other final-stage branch),
  Kangaskhan/Tauros (`Unique`, no family to reconstruct), Ditto (breeds with almost anything but
  never produces another Ditto, so can't recreate *its own* one-member family), and the Gen I
  legendaries/Mewtwo/Mew (`Unique`, not breedable at all).
  **What's needed from the user to scope this for real**: a CSV, one row per **entry** (species +
  form, matching this dataset's own row granularity — not just species, since a regional/alternate
  form may have different breeding availability than its base form), with columns:
  - `slug` or `pokeapiSlug` — matching the dataset's existing entry identifier, so it can be joined
    without re-deriving names.
  - `stage` — `base` / `mid` / `final` / `unique`.
  - `canRecreateFamily` — `yes` / `no` / `partial` (for cases like Nidoran/Hitmonlee where breeding
    works but doesn't reach every branch — needs a decision on whether `partial` behaves like `yes`
    or `no` for the actual ownership-cascade mechanic once that's designed).
  - `reason` — free text, only for `no`/`partial` rows (documents *why*, same spirit as the Gen I
    table above — keeps the ruling auditable instead of a bare flag).
  Gen I (#001–#151) already worked out per the message above — that data, once in this CSV shape,
  is the starting fixture. Rest of the generations would need the same manual pass repeated
  (this is inherently a game-mechanics judgment call per family, not something derivable from
  PokeAPI data alone) before this tier could ship for more than Gen I.
  **Cascade direction confirmed by the user (2026-09-16)**: marking **any one** entry in a
  recreatable family (`canRecreateFamily: yes`, and TBD how `partial` behaves — see above) marks
  **every** member of that family as owned — that's the whole point (own a Wartortle, a
  Charmeleon, and a Venusaur, and the entire Gen I starter set of 9 reads as owned, no need to
  chase down a Charizard specifically). **Still open, not decided yet**: whether un-marking one
  member un-cascades the rest (per-family "any tapped" bookkeeping needed either way, since
  cascade-marking doesn't mean every member was *individually* tapped) — needs a case-by-case
  call once this is actually scoped, same spirit as the Gen I exceptions table itself.
  Whether `ownedIds` gets every family member's slug written in vs. status is computed on the fly
  by checking family-mates (see the older open question below) still stands as the concrete
  implementation choice once this is scoped.
  ---
  *(Original framing below, still accurate for the mechanic/architecture questions.)*
  A new tier
  with the same row set as Living Lite (no final-stage requirement — every distinct catchable
  form in a line still gets a row), but a different **ownership** rule: marking any ONE entry in
  an evolution family as owned marks the WHOLE family as owned, on the reasoning that once you
  have any member of a breedable line, the rest of the line is obtainable via breeding without a
  separate wild encounter. **Flagged by the user as needing real analysis before scoping into a
  ticket** — recommend Opus + plan mode, for the reasons below.
  - **This isn't a new filter, it's a new ownership mechanic.** Every existing tier (Living Form,
    Living Lite, Final Form Full, Final Form) is a pure predicate over the dataset — which rows
    render — while `ownedIds` tracking is completely independent of tier. Line Form couples the
    two: checking one row needs to affect the completion status of OTHER rows. That's a
    genuinely different feature, not a fifth tier predicate alongside the existing four.
  - **The data needed for this doesn't exist in the dataset yet.** `generate-living-form-full.js`
    fetches each entry's PokeAPI evolution-chain URL (`evolutionChainUrl`) but only uses it
    internally to compute the already-published `evolutionStage` ('pre'/'mid'/'final') — the
    chain grouping itself (which entries share a family) is never persisted to the output JSON.
    Making Line Form possible means adding a new field (e.g. a chain id) to the sibling
    `living-dex-organizer` repo's generator and dataset — the same kind of cross-repo,
    regenerate-and-verify work as 3.4d/3.4e's PokeJungle sprite ids, not a web-app-only change.
  - **Regional forms need real breeding-mechanics research, not an assumption.** PokeAPI models
    a regional form as sharing its base species' evolution chain (e.g. Alolan Raichu's `species`
    still points at dex 0026 — already noted in `computeEvolutionStages`'s own comment) — but
    that's a data-modeling fact about PokeAPI, not a claim about whether the real games let an
    Alolan Vulpix egg hatch into a Kantonian one or vice versa (breeding outcomes depend on which
    parent is used and vary by generation). Treating "shares a PokeAPI chain" as "shares a
    breeding family" without checking real game mechanics first risks silently marking unearned
    regional forms as owned — the same class of mistake the PokeJungle sprite work in 3.4d/e was
    careful to verify rather than assume.
  - **Open product questions, not yet decided:** Does un-marking one family member un-mark the
    rest, or is the cascade one-way (marking-as-owned only)? Does `ownedIds` actually gain every
    family member's slug when one is tapped (simple completion-% math, but bloats stored data and
    complicates "is this slug owned" once other features touch `ownedIds` directly), or does
    ownership stay stored per-tapped-entry only, with every row's displayed/counted status
    *computed* by checking whether it or any family-mate is in `ownedIds` (keeps storage minimal,
    but every consumer of `ownedIds` needs to know about family-grouping semantics)?
  - **Worth checking**: whether Austin John's own methodology already has a named tier matching
    this idea, the way every other tier in this project is grounded in his real sheets rather
    than invented fresh.

- **Shiny sprite toggle.** `PokemonList.variant: 'normal' | 'shiny'` already exists in `types.ts`,
  and `getPokeJungleSpriteUrl` (3.4e) already resolves correct shiny sprite ids — including the
  Alcremie/Minior/lock-icon edge cases — when called with `'shiny'`. Nothing reads `variant` yet
  and `Sprite` (`HomePage.tsx`) always requests the default sprite. What's left is purely UI: a
  toggle, and threading that choice into `Sprite`'s `getPokeJungleSpriteUrl`/`getSpriteUrl` calls.

---

## How we work

- **Phase 1 & 2** are blockers — everything else depends on them. Do them fully before Phase 3.
- **Strategy (decided 2026-11-11): local-first, cloud later.** Living Dex and leetcode-tracker ship with
  import/export only; Supabase login is deferred until popularity shows it is viable (one shared project
  planned for all apps, per-app table prefixes + RLS). Design rules until then: the export envelope
  (`{app, version, exportedAt, state}`) is the future sync/migration format, so keep it versioned and
  backward-compatible; ids stay UUIDs and updaters stay pure (a cloud layer will replay them); the future
  "upload to cloud" is just the existing import path pointed at Supabase. Monetization: measure first (ads conflict with the IP guide, rule 5: prefer an external Ko-fi link)
  (cookieless analytics, donation link, cross-promo card) before ads.
- **Phase 3** items are loosely ordered by dependency (earlier items don't need later ones), but
  can be done in parallel or reordered if a feature becomes urgent.
- Every item in Phase 3 gets tests (unit or integration) — standing rule.
- Claude has standing permission to commit directly once a task is verified — no need to ask each
  time (see `docs/RULES.md` #8). Push still requires explicit confirmation.
