# Payroll Tycoon

Payroll Tycoon is a Turkish-language mobile browser game about growing a one-person payroll office in a garage into a payroll company with its own headquarters over ten years (120 in-game months).

Each month starts with planning (take client offers, hire, buy desks and equipment, train, assign work, pick overtime and tea plans, move office), then runs four weeks of payroll work with the occasional event card, and closes with a report: fees in, rent, living costs and salaries out, late or wrong payrolls costing client satisfaction and reputation. Five offices open step by step, from the garage to the headquarters with a software team, an own payroll program and a branch. Five rival firms grow alongside you. Month 120 scores the company and gives it a title; you can carry on in endless mode. Three months in a row of negative cash after month 7 is bankruptcy.

Sound effects and music are synthesized in the browser (`src/sound.ts`, `src/music.ts`); there are no audio files. The music is a calm four-bar loop that gains bass, a melody and a hi-hat as the office grows. Both have their own switch under **Profil → Oyun**.

The one-page design, with the loop, the actions and the main numbers, is in [DESIGN.md](DESIGN.md).

Payroll work is abstracted into work points, fees and error risk. Nothing in the game is a real tax or social-security calculation.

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
npm run screens      # every main screen at 360/390/430 px into shots/<date-time>/ (SCREENS_LABEL=name to tag a run)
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

`http://localhost:5173/?gallery` shows every office drawing (levels 1–5, the software office and the branch) with switches for team size, equipment, extras, Happy Hour and progress, then all character looks and sector icons. It never reads or writes the save.

Progress is stored in this browser's local storage. The **Kayıt** menu offers JSON backup download/import and restore points for the last 12 month starts. A corrupt or unsupported save is not silently reset; choose a valid backup or explicitly start a new game to replace it.

## Scope and verification

The game has no account, server, cloud sync, backend, or real payroll compliance; everything runs and saves in the browser. The office is an isometric pixel-art scene per office level, with the founder, the team and the office's own staff at their desks. It is designed portrait-first for mobile (scene on top, task panel below with a sticky primary action) and also supports landscape mobile and desktop browser viewports; layout switches on aspect ratio, and there is no rotate prompt.

Responsive layouts are CSS viewport behavior. They have not been certified on physical iOS or Android devices. A browser preview and automated build do not establish real-device touch, notch, or performance compatibility.

The current design is [DESIGN.md](DESIGN.md). The original prototype brief and design references are in `docs/WEB_PROTOTYPE_BRIEF_v0.2.md` and `docs/reference/`; the roadmap notes are in `docs/ROADMAP_NOTES.md`.
