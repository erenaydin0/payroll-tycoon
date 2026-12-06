# Payroll Tycoon

Payroll Tycoon is a small Turkish-language browser prototype about running a one-person payroll office. The playable P0 covers one client and a guided monthly loop: accept a contract, inspect a document, calculate and approve payroll, collect the invoice, close the month, and start the next one. The office scene uses the supplied PNG layers.

The payroll worksheet is fictional and demonstrates arithmetic only. It is not a real tax or social-security calculation. The employee's net payroll is not deducted from the company's cash; the domain tracks the client invoice, rent, and founder expense.

## Run locally

Requirements: Node.js and npm.

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # deterministic domain and save tests
npm run typecheck    # TypeScript check
npm run build        # typecheck and production bundle
npm run preview      # preview dist/
npm run balance      # long printed balance report (BALANCE_SEEDS=40 for a quick look)
```

### Debug addresses (dev server only)

`npm run dev` accepts a test scenario in the address. It plays in memory, so your real save is never touched, and a purple badge says so. Production builds leave all of this out.

```text
http://localhost:5173/?scenario=18                         18 months played by the bot, at the next month's start
http://localhost:5173/?scenario=18&stop=report&tab=team    stop at the month report, open the team tab
http://localhost:5173/?scenario=30&stop=midMonth&seed=7    another random stream from month 2 on
http://localhost:5173/?scenario=0&tips=off                 a new company, first-run tips hidden
```

`stop` is `monthStart`, `midMonth`, `report` or `finale`; `tab` is `office`, `clients`, `team`, `invest`, `finance` or `profile`. In the console, `GAME.state`, `GAME.dispatch(action)` and `GAME.scenario(months, stop, seed)` work on any dev page (a scenario switches that tab to memory too). The hidden `<pre id="debuglog">` holds a one-line state summary for scripts.

Progress is stored in this browser's local storage. The **Kayıt** menu offers JSON backup download/import and up to three restore points. A corrupt or unsupported save is not silently reset; choose a valid backup or explicitly start a new game to replace it.

## Scope and verification

The prototype has no account, server, cloud sync, backend, real payroll compliance, or additional employees. It is a fixed isometric scene with a seated founder and a single client. It is designed portrait-first for mobile (scene on top, task panel below with a sticky primary action) and also supports landscape mobile and desktop browser viewports; layout switches on aspect ratio, and there is no rotate prompt.

Responsive layouts are CSS viewport behavior. They have not been certified on physical iOS or Android devices. A browser preview and automated build do not establish real-device touch, notch, or performance compatibility.

The product brief and design references are in `docs/WEB_PROTOTYPE_BRIEF_v0.2.md` and `docs/reference/`.
