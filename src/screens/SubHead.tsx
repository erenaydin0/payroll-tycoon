import { BackIcon } from '../sheetIcons'

/** Header of a sub-page (hiring, new clients): a back button and the title. */
export default function SubHead({ title, back }: { title: string; back: () => void }) {
  return <header className="screen-head"><button type="button" className="back-button" onClick={back} aria-label="Geri"><BackIcon /></button><h2>{title}</h2></header>
}
