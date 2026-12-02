<p align="center">
  <img src="assets/readme-banner.svg" alt="Zarki — a quiet little offline money journal" width="760" />
</p>

<p align="center">
  <em>Keep track of your pesos, accounts, and budgets without accounts, subscriptions, or cloud sync.</em>
</p>

---

### What's inside

Zarki lives completely on your phone (`AsyncStorage`), so it opens fast and never phones home.

- **Text-to-log chat** — Type *"coffee 95 and lunch 180 on gcash"* or ask *"how much did I spend on groceries this week?"* and the on-device parser handles it without internet.
- **50 / 30 / 20 check-in** — Splits your monthly spending into Needs, Wants, and Savings, with one-tap overrides if a category belongs somewhere else.
- **Net worth at a glance** — Tracks cash/debit, credit cards (with available credit), loans, investments, crypto, and fixed assets in one place.
- **Planning & PH taxes** — Monthly category limits, 0% / term installment tracking, who-owes-whom notes, and a BIR 2026 tax estimator (graduated TRAIN Law & 8% gross).
- **Built-in calc keypad** — A floating `+ − × ÷` keypad so you don't have to wrestle the system keyboard when entering numbers.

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
  <sub>Built with Expo SDK 58, React Native 0.88, TypeScript, and FlashList.</sub>
</p>
