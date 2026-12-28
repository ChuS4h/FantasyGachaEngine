# Fantasy Gacha Engine

Reusable fantasy-themed, offline-first web gacha engine.

## Locked decisions
- Platform: Web
- Storage: Offline/local
- Per-banner configurable pity
- In-app dashboard/editor planned
- Rp0 / no paid API dependency

## Phase 1
- Modular gacha core, weighted rarity selection and validation
- Soft/hard pity, featured chance and guarantee
- Single and ten-pull UI, collection and history
- Local browser save

## Phase 2
- Multiple selectable banners
- Independent pity and featured-guarantee state per banner
- Per-banner soft pity, hard pity, featured pool and featured chance
- Banner-aware pull history
- Configuration validation for banner-specific settings

## Run
Deploy using GitHub Pages or another static host. ES modules require HTTP(S); do not open index.html directly with file://.

## Limitations
This is a local simulation. Browser storage can be cleared, and client-side state can be modified. It is not suitable for a competitive or real-money economy without a trusted server. Full CRUD dashboard, import/export and automated tests remain future work.
