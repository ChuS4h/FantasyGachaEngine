# Fantasy Gacha Engine

Reusable fantasy-themed, offline-first web gacha engine.

## Locked decisions
- Platform: Web
- Storage: Offline/local
- Pity: Configurable per banner
- Content management: In-app dashboard/editor planned
- Demo content: Fantasy characters, rarity tiers and featured banner
- No paid API dependency

## Phase 1 implemented
- Modular JavaScript gacha core
- Weighted rarity selection and exact rate validation
- Configurable soft pity and hard pity
- Featured character chance and guarantee state
- Single and ten-pull interface
- Local browser save for currency, collection, pity and history
- Collection, history and read-only engine configuration views

## Run
Deploy through GitHub Pages or another static host. JavaScript ES modules generally require HTTP(S), so do not open index.html directly as a file:// URL.

## Limitations
This is a local simulation. Browser storage can be cleared, so backup/export is still needed. Client-side state can be modified by users; this is not suitable for a competitive or real-money economy without a trusted server. Full CRUD dashboard, import/export, automated tests and hardening are future phases.
