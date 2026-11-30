# PT P0 03B Playable game integration

You are the MiMo UI implementation developer. The manager does not write application code. Implement the first playable game by integrating the completed domain, save API and OfficeScene. Read `docs/WEB_PROTOTYPE_BRIEF_v0.2.md` and the actual `docs/tasks/PT-P0-02-API.md` first. Use the exported types and functions rather than inventing a parallel game state or duplicating financial calculations.

## Ownership

Own App.tsx, styles.css, presentation components if genuinely necessary, README and small OfficeScene styling/placement adjustments. Do not change game.ts, save.ts, their tests, package dependencies or reference docs. If a domain/API defect blocks you, report it for DeepSeek instead of patching that module. No new packages. Do not commit, push, deploy or create subagents.

## Product and visual design

- Turkish full-page standalone game. Warm, inviting isometric office is the main scene. Use the real PNGs and OfficeScene component. Exactly one founder, no Tekin Abi, monitor or extra employee.
- Navy header with readable cash, game month and stage/progress. Compact Müşteri / Bordro / Finans navigation. Active task in a cream side panel. On short landscape phones the task panel may scroll internally or cover part of the scene; no inaccessible action below a clipped viewport.
- Show the entire office room within available scene space. Keep founder seated plausibly behind desk, paper much smaller than tabletop, cabinet away from the door. Check visible sprite padding when adjusting sizes. Avoid figures floating above the floor or a desk occluding the founder's head.
- Landscape-only mobile; portrait phones get the rotate screen. Support safe areas, 16:9 and 16:10 desktop, and short landscape sizes around 844×390 and 667×375. Body text at least 16px, controls roughly 44–48px, clear focus and semantic labels. Respect reduced-motion.
- Exact project palette. Normal text must be legible: do not use small white type on the light teal background. No remote fonts, stock images, decorative dashboard charts, store buttons, locked future sections or backend/admin jargon in the player's screen.

## Complete loop

Offer: show Mavi Fırın contract, one invoice per month and price, with “Müşteriyi kabul et”.

Documents: show an approachable paper-style sample with an obviously missing signature. Give a few large labeled choices, including the correct missing-signature choice from the API. Wrong choices should show useful Turkish feedback and allow correction.

Calculation: show fictional base pay 3000 OB + extra 250 OB - deductions 400 OB. Let the player choose the net amount, including correct 2850 OB; pass smallest-unit values to the domain. Explain that this worksheet is the client's employee payroll, not a bill charged to the player's company.

Approval: a summary and “Bordroyu onayla”. Collection: “Ödemeyi tahsil et”, followed by clear paid status and “Ayı kapat”. Closing: show real domain report of revenue, rent/founder expenses, profit/loss and ending cash; “Sonraki aya geç” starts the fresh period.

Use state-driven button availability and the reducer's guards for double clicks. Useful notices should use an appropriate live region, not rely only on color. The player should always understand the next action. Tabs must do something meaningful; changing a tab must not reset gameplay or bypass phases.

## Saves and recovery

Initialize from the real load API. Save meaningful changes using the real save API, preserving its last-three restore points. Avoid duplicate history entries from StrictMode or unchanged renders. Display a concise saved status and visible failures. Reload must resume the same phase without replaying money effects.

Provide a discoverable small save menu for JSON download, JSON file import, and choosing a restore point. Use the real validated import function and handle async/file errors. No secret automatic reset: an unrecoverable stored save must present a clear recovery choice, preserving old data until the player explicitly chooses to replace it. Unsupported-version errors must be understandable.

## Verification and report

Run typecheck, build and the existing test suite after the domain developer has finished. Do not weaken or edit their tests to make integration pass. The manager will run the entire loop and reload recovery in a browser and return any issues to you. Update README to reflect actual playable scope and commands; distinguish emulated viewport tests from real device tests.

Return changed files, commands/results and any remaining limit. Finish and stop for manager review.
