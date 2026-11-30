import Avatar from './Avatar'
import { HAIR_COLORS, HAIR_LABELS, OUTFIT_COLORS, OUTFIT_LABELS, SKIN_COLORS, SKIN_LABELS, randomLook, type Look } from './look'

type Props = { look: Look; onChange: (look: Look) => void }

function Swatches({ title, colors, labels, value, onPick }: { title: string; colors: readonly string[]; labels: readonly string[]; value: number; onPick: (index: number) => void }) {
  return (
    <div className="creator-row">
      <span>{title}</span>
      <div className="creator-swatches" role="radiogroup" aria-label={title}>
        {colors.map((color, index) => (
          <button key={color} type="button" role="radio" aria-checked={value === index} aria-label={`${title}: ${labels[index]}`} onClick={() => onPick(index)}><i style={{ background: color }} /></button>
        ))}
      </div>
    </div>
  )
}

/** Layered character creator: skin, hair, outfit, glasses and a random button. */
export default function CharacterCreator({ look, onChange }: Props) {
  return (
    <section className="creator" aria-label="Karakter oluştur">
      <div className="creator-preview"><Avatar look={look} scale={4} label="Kurucu önizlemesi" /></div>
      <div className="creator-row">
        <span>Kurucu</span>
        <div className="segmented creator-segmented" role="radiogroup" aria-label="Kurucu">
          {([['f', 'Kadın'], ['m', 'Erkek']] as const).map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={look.style === value} onClick={() => onChange({ ...look, style: value })}>{label}</button>
          ))}
        </div>
      </div>
      <Swatches title="Ten rengi" colors={SKIN_COLORS} labels={SKIN_LABELS} value={look.skin - 1} onPick={(i) => onChange({ ...look, skin: (i + 1) as Look['skin'] })} />
      <Swatches title="Saç rengi" colors={HAIR_COLORS} labels={HAIR_LABELS} value={look.hair} onPick={(i) => onChange({ ...look, hair: i })} />
      <Swatches title="Kıyafet" colors={OUTFIT_COLORS} labels={OUTFIT_LABELS} value={look.outfit} onPick={(i) => onChange({ ...look, outfit: i })} />
      <div className="creator-row">
        <label className="creator-check"><input type="checkbox" checked={look.glasses} onChange={(event) => onChange({ ...look, glasses: event.target.checked })} /> Gözlük</label>
        <button type="button" className="chip" onClick={() => onChange(randomLook(Math.random))}>🎲 Rastgele karakter</button>
      </div>
    </section>
  )
}
