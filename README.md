# NODEWORKS

A modern industrial node-management simulation game for web and Android.

**Design pillars**
- Build industrial networks on a free canvas with optional grid snapping.
- Connect functional machine, logistics, energy and logic nodes.
- Run data-driven multi-industry production chains.
- Combine active factory management with idle progression.
- Share one TypeScript game core across web and Android.

## Current status

Playable foundation with a touch-friendly node workspace, multi-industry production simulation, economy, grid imports/exports, renewable generation, battery storage and a research-driven technology tree. Research unlocks advanced recipes and power infrastructure while improving production yield and energy efficiency.

## Stack

- React + TypeScript + Vite
- PixiJS for the game workspace renderer (introduced with the workspace milestone)
- Zustand for UI state
- IndexedDB for local saves
- Capacitor for Android packaging

## Development

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

## Project structure

- `src/app`: application shell and screens
- `src/game`: shared game-domain types and definitions
- `src/content`: data-driven resources, recipes, machines and industries
- `src/features`: UI feature modules
- `src/styles`: design tokens and global styles
- `docs`: architecture and content authoring notes

## Platforms

The web app is the primary development target. Android will be packaged from the same app with Capacitor after the responsive workspace foundation is in place.
