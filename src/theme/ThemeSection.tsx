import type { AccountDispatch } from '../account/accountReducer'
import { themeOffer } from '../account/kaseView'
import type { Wallet } from '../account/wallet'
import { isThemeUnlocked, themesOwnedBy } from './ownership'
import { chooseTheme, useThemeId } from './theme'
import { DEFAULT_THEME_ID, THEMES } from './themes'
import './ThemeSection.css'

/**
 * The "Tema" section of the profile screen: one swatch card per theme, the current one marked. A locked theme keeps its
 * swatch and shows its Kaşe price with a buy button (disabled, with the reason, while the balance is short); once
 * bought it can be picked at once. The wallet comes from the app shell, so a purchase shows without a reload.
 */
export default function ThemeSection({ wallet, dispatch }: { wallet: Wallet; dispatch: AccountDispatch }) {
  const current = useThemeId()
  const owned = themesOwnedBy(wallet)
  return (
    <>
      <h3 className="section-label">TEMA</h3>
      <div className="theme-grid" role="radiogroup" aria-label="Tema">
        {THEMES.map((theme) => {
          const selected = theme.id === current
          const unlocked = isThemeUnlocked(theme.id, owned)
          const offer = themeOffer(wallet, theme.id, theme.id === DEFAULT_THEME_ID)
          return (
            <div key={theme.id} className={`theme-item${unlocked ? '' : ' is-locked'}`}>
              <button
                type="button"
                role="radio"
                aria-checked={selected}
                aria-disabled={!unlocked}
                className={`theme-card${selected ? ' is-current' : ''}`}
                onClick={() => { if (unlocked) chooseTheme(theme.id) }}
              >
                <span className="theme-swatch" aria-hidden="true">
                  {theme.swatch.map((colour, index) => <i key={index} style={{ background: colour }} />)}
                </span>
                <span className="theme-name">{theme.name}</span>
                <small>{selected ? 'Seçili' : unlocked ? 'Sende' : `Kilitli · ${offer.price} Kaşe`}</small>
              </button>
              {!unlocked && offer.itemId && (
                <>
                  <button type="button" className="chip chip-solid theme-buy" disabled={!offer.affordable} aria-describedby={offer.reason ? `theme-why-${theme.id}` : undefined} onClick={() => dispatch({ type: 'BUY_ITEM', itemId: offer.itemId! })}>
                    {offer.price} Kaşe ile aç
                  </button>
                  {offer.reason && <small id={`theme-why-${theme.id}`} className="theme-why">{offer.reason}</small>}
                </>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
