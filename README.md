# Living Dex App

Web and mobile app for tracking a Pokémon Living Dex — mark which entries you own across one or
more custom lists, each with its own tier (#1 Final Form, #2 Final Form Full, #3 Living Lite,
#4 Living Form, #5 Living Form Full) and a box plan so Box/Slot stay put when the collection grows.
TypeScript monorepo sharing business logic between a React 19 web app and a React Native + Expo
mobile app.

> **Disclaimer.** Living Dex is an independent, unofficial fan-made tool for informational and educational
> use. It is not affiliated with, endorsed by, sponsored by or associated with Nintendo, Game Freak, Creatures
> Inc. or The Pokémon Company. All character names, trademarks, game data and related images are the property
> of their respective owners. IP rules for this project: see the IP guide in the Obsidian vault.

**Credits.** Pokémon data uses [PokeAPI](https://pokeapi.co), per-game availability was compiled by the author from PokeAPI, [Smogon](https://www.smogon.com), [Limitless VGC](https://limitlessvgc.com), [Serebii](https://www.serebii.net) and [PokémonDB](https://pokemondb.net), and Pokémon GO availability comes from [PvPoke](https://github.com/pvpoke/pvpoke) (MIT). Sprites are loaded at run time from PokeAPI and PokeJungle (never bundled) and belong to their respective owners.

This repo is only the app. The dataset and tier predicates (`@cmodernel/living-dex-tiers`) are
built and versioned in the sibling
[`living-dex-organizer`](https://github.com/CModernel/living-dex-organizer) repo, checked out
alongside this one.

## Structure

```
living-dex-app/
├── apps/
│   ├── web/                 React 19 + Vite + Tailwind v4 (GitHub Pages)
│   └── mobile/                React Native + Expo SDK 54 (iOS/Android via Expo Go)
├── packages/
│   └── business-logic/         Shared types, dataset fetching, storage abstraction
├── TODO.md                      Phase-by-phase roadmap and implementation history
└── docs/RULES.md                 Working rules for AI assistants in this repo
```

## Stack

| | Web | Mobile |
|---|---|---|
| UI | React 19.1.0 | React 19.1.0 + React Native 0.81.5 |
| Routing | react-router v7 | React Navigation v7 (bottom tabs) |
| Styling | Tailwind CSS v4 (dark mode) | `ThemeContext` (mirrors web's color tokens) |
| Tests | Vitest + Testing Library | Jest (`jest-expo`) + Testing Library |
| Storage | `localStorage` adapter | `AsyncStorage` adapter |

**React is pinned to one exact version (`19.1.0`) everywhere in this monorepo** — `react-native`'s
bundled renderer requires an exact match, and letting it drift broke hooks at runtime (see
`TODO.md`'s 2.2). Don't loosen this without re-reading that first.

## Development

**Prerequisites:** Node.js 20.19+/22.12+, `living-dex-organizer` checked out as a sibling
directory, Expo Go on a physical device for mobile.

```bash
npm install                       # from repo root, installs all workspaces

npm run dev -w apps/web           # web dev server
npm run start -w apps/mobile      # mobile dev server (scan QR with Expo Go)

npm run test                      # all workspaces' tests
npm run test:e2e -w apps/web      # Playwright UI tests (desktop, 375 px and Safari; first `npx playwright install webkit`)
# Dev only: open http://localhost:5173/living-dex-app/?debug for the debug panel (TODO 3.20)
# The production build is an installable, offline-capable PWA (TODO 3.39): service worker in apps/web/public/sw.js
# Optional cloud sync with Supabase: setup in docs/SUPABASE.md (TODO 3.40-3.44); privacy: docs/PRIVACY.md
npm run build:web                 # typecheck + production build
```

- **When the sheet's author publishes a new version**, rebuild the dataset by following
  [`../living-dex-organizer/docs/UPDATING-SHEETS.md`](../living-dex-organizer/docs/UPDATING-SHEETS.md).

## Roadmap

See `TODO.md` for the full history. **Phase 1** (setup) and **Phase 2** (routing/theme/storage
scaffolding) are done. **Phase 3** (features) is in progress — the main table (#20) works with
real data and persistence; tier selector, customizable columns, lists, and filtering are next.

## Deployment

**Web:** automatic — pushes to `main` deploy to GitHub Pages via
`.github/workflows/deploy-web.yml`. **Mobile:** not yet deployed; developed via Expo Go.

## License

MIT — see `LICENSE` file.
