<p align="center">
  <img src="assets/readme-banner.svg" alt="Zarki — a quiet little offline money journal" width="760" />
</p>

<p align="center">
  <em>Keep track of your pesos, accounts, and budgets in a calm monochrome OLED journal — no accounts, subscriptions, or cloud sync.</em>
</p>

<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-v1.1.0-1F1F23?style=flat&labelColor=09090B" alt="Version v1.1.0" /></a>
  <img src="https://img.shields.io/badge/expo-SDK%2058-1F1F23?style=flat&labelColor=09090B" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/offline--first-AsyncStorage-1F1F23?style=flat&labelColor=09090B" alt="Offline-First" />
</p>

---

### What's inside

Zarki lives completely on your phone (`AsyncStorage`), so it opens fast and never phones home.

- **Native monochrome OLED UI** — Calm neutral zinc surfaces (`#09090B` / `#141416`), custom **Allo** variable typography, persistent balance-privacy masking, and tap-to-inspect 7-day activity bars.
- **One-screen transaction logger** — Log expenses, income, or transfers without scrolling: live `+ − × ÷` calculator keypad, real bank logos with live balances, bottom picker sheets, and a state-aware Save CTA.
- **Text-to-log offline chat** — Type *"coffee 95 and lunch 180 on gcash"* or ask *"how much did I spend on groceries this week?"* with persistent chat history and inline draft editing.
- **Net worth & multi-currency** — Tracks cash/debit, credit cards (with available credit), loans, investments, crypto, and fixed assets across Stack, Banner, Grid, and Compact views, with offline FX conversion and custom rate overrides.
- **50 / 30 / 20 & PH tax planning** — Monthly category budgets, customizable 50/30/20 splits, 0% / term installment tracking, recurring bills, who-owes-whom notes, and a BIR 2026 tax estimator (graduated TRAIN Law & 8% gross).

---

### Quick chat examples

```text
"coffee 95 and lunch 180 on gcash"    → logs two expenses at once
"spent 250" ... "maya"                → remembers what you were logging
"biggest expense this month?"         → answers from your local ledger
```

---

### Run it locally

```bash
git clone https://github.com/Ishiakari/zarki.git
cd zarki
npm install
npx expo start
```

Press `a` for Android, `i` for iOS, or scan the QR code in Expo Go.

If you want to type-check changes:

```bash
npx tsc --noEmit
```

---

<p align="center">
  <sub>Built with Expo SDK 58, React Native 0.88, TypeScript, Allo Font, and FlashList.</sub>
</p>
