import { countText } from '../../format'
import { peopleNews, retiringText } from '../../portfolio/peopleNews'
import type { Portfolio } from '../../portfolio'

/** The team screen's news strip: this month's leavers (the core's own reason line), open desks and retirements coming up. */
export default function TeamNews({ pf, month, onOpen }: { pf: Portfolio; month: number; onOpen: (id: string) => void }) {
  const news = peopleNews(pf, month)
  if (news.leavers.length === 0 && news.retiring.length === 0) return null
  return (
    <section className="pp-news" aria-label="Ekipteki gelişmeler">
      <ul>
        {news.leavers.map((leaver) => <li key={`${leaver.month}:${leaver.id}`} className={`pp-news-${leaver.reason}`}><span>{leaver.text}</span></li>)}
        {news.retiring.map((r) => (
          <li key={r.id} className="pp-news-retiring">
            <button type="button" className="pp-link" onClick={() => onOpen(r.id)}>{r.name}</button>
            <span>{retiringText(r).slice(r.name.length)}</span>
          </li>
        ))}
      </ul>
      {news.vacancies > 0 && <small>{countText(news.vacancies)} masa boş: aday listesinden birini işe alabilirsin.</small>}
    </section>
  )
}
