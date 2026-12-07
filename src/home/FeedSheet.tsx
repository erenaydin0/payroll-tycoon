import { useEffect } from 'react'
import { monthName } from '../calendar'
import { FEED_CAP, groupByMonth, type FeedItem, type FeedState } from '../app/feed'
import { OFFICE_LIMIT_TEXT } from '../game/timeView'
import Sheet from '../Sheet'
import './timeUi.css'

const ICON: Record<FeedItem['tone'], string> = { info: 'i', success: '✓', warning: '!' }

/**
 * "Gelişmeler": what happened on its own, newest first and grouped by month (the last FEED_CAP items). Opening it
 * marks everything read.
 */
export default function FeedSheet({ feed, vip, onRead, onClose }: { feed: FeedState; vip: boolean; onRead: () => void; onClose: () => void }) {
  useEffect(() => { onRead() }, [onRead])
  const groups = groupByMonth(feed.items)
  return (
    <Sheet title="Gelişmeler" onClose={onClose}>
      {groups.length === 0 && <p className="sheet-note">Henüz bir gelişme yok. Aylar kapandıkça, kararlar kendiliğinden verildikçe burada görürsün.</p>}
      {groups.map((group) => (
        <section key={group.month} className="feed-group" aria-label={`${group.month}. ay`}>
          <h3 className="section-label">{group.month}. AY · {monthName(group.month).toLocaleUpperCase('tr-TR')}</h3>
          <ul className="feed-list">
            {group.items.map((item) => (
              <li key={item.id} className={`feed-item feed-${item.tone}${item.unread ? ' is-unread' : ''}`}>
                <i aria-hidden="true">{ICON[item.tone]}</i>
                <span><strong>{item.text}</strong>{item.lines?.map((line) => <small key={line}>{line}</small>)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="sheet-note">Son {FEED_CAP} gelişme tutulur. {OFFICE_LIMIT_TEXT(vip)}.</p>
    </Sheet>
  )
}
