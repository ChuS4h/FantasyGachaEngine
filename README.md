# Fantasy Gacha Engine

Reusable fantasy-themed, offline-first web gacha engine.

## Locked decisions
- Platform: Web
- Storage: Offline/local browser database
- Per-banner configurable pity
- In-app dashboard/editor planned
- Rp0 / no paid API dependency

## Phase 1
- Modular gacha core, weighted rarity selection and validation
- Soft/hard pity, featured chance and guarantee
- Single and ten-pull UI, collection and history

## Phase 2
- Multiple selectable banners
- Independent pity and featured-guarantee state per banner
- Per-banner soft pity, hard pity, featured pool and featured chance
- Banner-aware pull history

## Phase 3
- IndexedDB save storage with localStorage fallback
- Migration of the previous localStorage save
- Versioned JSON backup export and restore
- Import validation and confirmation before replacing current progress
- Save status indicator

## Run
Deploy using GitHub Pages or another static host. ES modules require HTTP(S); do not open index.html directly with file://.

## Save and backup
Progress is stored in the current browser on the current device. Use **Export Backup** regularly. **Import Backup** replaces the current local progress after confirmation. Clearing browser site data can still erase the local save; keep backup files somewhere safe.

## Limitations
This is a local simulation. Client-side state can be modified and local saves do not sync across devices. It is not suitable for a competitive or real-money economy without a trusted server. Phase 4 adds local CRUD-style banner editing (create, update, delete) and character creation, with content stored in IndexedDB and localStorage fallback. Phase 5 adds rarity-specific summon result styling, reveal animations, refined fantasy banner effects, responsive mobile polish, focus states, and reduced-motion support. Phase 6 adds a Node.js automated test suite for rarity validation, weighted selection, hard pity, featured guarantee, banner-state validation, and pull limits. GitHub Actions runs the tests on pushes to main, pull requests, and manual dispatch. Browser/device QA and GitHub Pages deployment still require verification.
