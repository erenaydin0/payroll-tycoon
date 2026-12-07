import { isThemeUnlocked, ownedThemeIds } from './ownership'
import { chooseTheme, useThemeId } from './theme'
import { THEMES } from './themes'
import './ThemeSection.css'

/** The "Tema" section of the profile screen: one swatch card per theme, the current one marked. */
export default function ThemeSection() {
  const current = useThemeId()
  const owned = ownedThemeIds()
  return (
    <>
      <h3 className="section-label">TEMA</h3>
      <div className="theme-grid" role="radiogroup" aria-label="Tema">
        {THEMES.map((theme) => {
          const selected = theme.id === current
          const unlocked = isThemeUnlocked(theme.id, owned)
          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={!unlocked}
              className={`theme-card${selected ? ' is-current' : ''}`}
              onClick={() => chooseTheme(theme.id)}
            >
              <span className="theme-swatch" aria-hidden="true">
                {theme.swatch.map((colour, index) => <i key={index} style={{ background: colour }} />)}
              </span>
              <span className="theme-name">{theme.name}</span>
              <small>{selected ? 'Seçili' : unlocked ? ' ' : 'Kilitli'}</small>
            </button>
          )
        })}
      </div>
    </>
  )
}
