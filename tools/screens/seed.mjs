// Seeding a saved game for a Playwright context without ever running the app on an empty game first.
//
// The old way (goto the app, write the save from page.evaluate, reload) is a race: the first app instance boots on empty
// storage and writes its fresh game (src/app/useSaveSync.ts, `boot.fresh`) a moment after the load event, and platform
// storage keeps a memory copy that it writes back (src/platform/storage.ts). When that write landed after the evaluate,
// the scenario save was overwritten and the reload showed the setup wizard. A busy machine made it likely: the evaluate
// waits for the scenario module to be fetched and transformed, the app boot does not.
// Here the scenario is computed on a stub page that does not run the app (same origin, so the Vite dev server still
// serves scenario.ts), and the keys are written by an init script before any app code of the context's first document.
// A sessionStorage flag keeps later reloads from putting the seed back over the game's own saves.

/** Runs scenario(months, stop, seed) and the coach-tip list in a stub page of `base`'s origin; returns the storage entries. */
export async function scenarioEntries(context, base, { months, stop, seed }) {
  const page = await context.newPage()
  try {
    await page.route(`${base}/__seed`, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>seed</title>' }))
    await page.goto(`${base}/__seed`)
    return await page.evaluate(async ({ months, stop, seed }) => {
      const { scenario } = await import('/tools/screens/scenario.ts')
      const state = scenario(months, stop, seed)
      // Coach cards are covered by their own scenario; here they would block every screen.
      const coach = await import('/src/coach.ts')
      const ids = new Set()
      for (let m = 1; m <= 120; m += 1) for (const w of [1, 2, 3, 4]) {
        const probe = { ...state, month: m, portfolio: state.portfolio && { ...state.portfolio, week: w } }
        try { for (const id of coach.coachTipIds(probe)) ids.add(id) } catch { /* shape differences: ignore */ }
      }
      for (const id of ['coach-job', 'coach-work', 'coach-offers', 'coach-overtime', 'goals', 'load', 'invest', 'morale']) ids.add(id)
      for (const level of [2, 3, 4, 5]) { ids.add(`level-${level}`); ids.add(`level-${level}-next`) } // move-in tips (week phase only)
      const { SAVE_VERSION } = await import('/src/save.ts')
      return {
        'payroll-tycoon-tips-v1': JSON.stringify([...ids]),
        'payroll-tycoon.save': JSON.stringify({ version: SAVE_VERSION, current: state, restorePoints: [] }),
      }
    }, { months, stop, seed })
  } finally {
    await page.close()
  }
}

/** Before the first app code of every page of `context`: writes `entries` once per tab (not again after a reload). Call after scenarioEntries. */
export async function seedOnce(context, entries) {
  await context.addInitScript((items) => {
    try {
      if (sessionStorage.getItem('screens-seeded')) return
      sessionStorage.setItem('screens-seeded', '1')
    } catch { return }
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value)
  }, entries)
}
