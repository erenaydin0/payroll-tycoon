// Shooting under a palette theme (THEME=gece / SCREENS_THEME=gece). Paid themes are owned through the Kaşe wallet
// (src/theme/ownership.ts), so a run seeds a wallet that owns every theme next to the theme key, and checks after
// loading that the page really wears the theme: a silent fall-back to the default palette fails the run.
// A `?scenario=` debug session grants every theme in its in-memory wallet by itself (src/app/boot.ts bootWallet);
// the seeded wallet covers the runs that load a normal save.

const THEMES_OWNED = ['theme:gece', 'theme:sepya', 'theme:nane', 'theme:gunbatimi']
// Mirrors src/account/wallet.ts (version 3). If the shape changes, the wallet is refused, the theme falls back and
// expectTheme() below fails the run: update this literal then.
const WALLET = JSON.stringify({ version: 3, balance: 0, earned: 0, spent: 0, achievements: {}, ceremony: { week: -1, kase: 0 }, owned: THEMES_OWNED, ads: { day: -1, kase: 0 }, receipts: [], iap: [] })

/** Before every page load of `target` (a Playwright context or page): the theme key and a wallet that owns it. */
export async function useTheme(target, theme) {
  if (!theme) return
  await target.addInitScript(({ id, wallet }) => {
    localStorage.setItem('payroll-tycoon.theme', id)
    localStorage.setItem('payroll-tycoon.wallet', wallet)
  }, { id: theme, wallet: WALLET })
}

/** Throws when the page does not wear `theme` (the default theme has no data-theme attribute). */
export async function expectTheme(page, theme) {
  if (!theme) return
  await page.waitForSelector('#root > *', { timeout: 15000 }).catch(() => {})
  const shown = await page.evaluate(() => document.documentElement.getAttribute('data-theme') ?? 'varsayilan')
  if (shown !== theme) throw new Error(`Tema ${theme} istendi ama ekranda ${shown} var (tema açılmadı ya da kimliği yanlış).`)
}
