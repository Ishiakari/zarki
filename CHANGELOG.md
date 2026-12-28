# Changelog

All notable changes to **Zarki** are documented here.

## [1.1.0] — 2026-12-28

### Added
- **Monochrome Lucky Cat Brand Identity** — New monochrome Lucky Cat `"Z"` Coin app icons (`icon`, `adaptive-icon`, `splash-icon`, `favicon`, `mascot`) and animated README banner.
- **Allo Variable Typography** — Bundled `AlloVariable-Friendly.ttf` and oblique faces via `expo-font` with app-wide `Typography` wrappers.
- **One-Screen Native Transaction Logger** — Grouped native form card with real bank logos, live balances, sliding segmented control, spring-animated bottom picker sheets, and state-aware Save CTA.
- **Persistent Balance Privacy** — Hidden-balance toggle (`isBalanceHidden`) now persists in `AsyncStorage` across tab switches and app restarts.
- **Tap-to-Inspect 7-Day Activity** — Staggered animated bar chart with tap-to-inspect daily spend and 7-day total readout.
- **Multi-Currency FX & Offline Chat Upgrades** — Offline cross-rate FX conversion with custom rate overrides in Settings, persisted chat history, and inline draft editing.
- **CI/CD & OTA Updates** — Added GitHub Actions TypeScript CI + automatic EAS Update (`expo-updates`) CD on pushes to `main`.

### Changed & Improved
- **Native Monochrome OLED Theme** — Switched surfaces to calm neutral zinc (`#09090B` / `#141416` / `#1F1F23`) with soft off-white text (`#F4F4F5`) and desaturated semantic accents.
- **UI Polish Pass** — Concentric radii, neutral `1px` logo/avatar outlines, unified `1px` card borders, and ≥44px touch targets across Wallet, History, Chat, Settings, and modals.
- **Clean Architecture & Bundle Trim** — Extracted `FinanceRepository` (`src/data/`) and pure `ledgerUseCases` (`src/domain/`), and removed 44 unused bank logos (337.7 KB freed).

### Fixed
- Fixed Wallet Grid view cards collapsing into narrow vertical pills (`ScalePressable` width hoisting).
- Fixed Android 3-button navigation bar overlapping the `Done` button in transaction picker sheets.

---

## [1.0.0] — Initial Release
- Offline-first personal finance journal with Wallet, History, Plan (50/30/20, budgets, goals, debts, installments, PH 2026 BIR tax estimator), built-in calculator keypad, and offline text-to-log chat.
