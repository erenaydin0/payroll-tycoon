import { RIVAL_FOUNDER, RIVAL_NAME } from '../lateGame'
import { INCENTIVE_LABELS, OFFICE_NAMES, incentivesOpenedOn } from '../portfolio'
import Dialog from './Dialog'
import '../screens/incentives.css'

/** The welcome card of a new office, with Tekir Abi's and the rival's lines. */
export default function MoveInDialog({ level, tekir, onClose, onDone }: { level: 2 | 3 | 4 | 5; tekir: boolean; onClose: () => void; onDone: () => void }) {
  const opened = incentivesOpenedOn(level)
  return (
    <Dialog className="sheet" role="dialog" label="Yeni ofis" backdropClass="sheet-backdrop" onClose={onClose}>
        <div className="sheet-head"><h2>{OFFICE_NAMES[level]}</h2></div>
        <div className="sheet-body">
          <section className="sheet-section">
            {level === 2
              ? <p><strong>Tekir Abi</strong> kapıda, elinde çay tepsisi: “Hoş geldiniz! Ekip sekmesinden ilk elemanınızı işe alabilirsiniz. Beni de oradan işe alırsanız çaylar benden.” (Maaşı Ekip sekmesinde yazar.)</p>
              : level === 3
              ? (tekir
                ? <p><strong>Tekir Abi</strong> camdan şehre bakıyor: “Garajdan buraya geldik, valla bravo. Artık daha geniş bir yerimiz var, çaylar yine benden. Büyük müşteriler artık kapını çalacak.”</p>
                : <p>Cam duvarlı yeni ofiste daha geniş bir yer var. Büyük müşteriler artık kapını çalacak. Çay için Tekir Abi'yi Ekip sekmesinden işe alabilirsin; maaşı orada yazar.</p>)
              : level === 5
              ? <p>Genel Merkez’de Ekip sekmesinden departman yöneticileri atayabilirsin. Yazılım ofisine sahnenin yanındaki oklarla geçebilirsin.</p>
              : (tekir
                ? <p><strong>Tekir Abi</strong> sesini alçaltıyor: “Yönetim katı bu. Şu gözlüklü beyefendi Köksal Bey, dosyaları sadeleştirmekte üstüne yok; maaşı da ona göre. Çaylar yine benden.”</p>
                : <p>Yönetim katına hoş geldin. Şu gözlüklü beyefendi Köksal Bey: dosyaları sadeleştirmekte üstüne yok, maaşı da ona göre. Çay için Tekir Abi'yi Ekip sekmesinden işe alabilirsin; maaşı orada yazar.</p>)}
            {level === 4 && <p><strong>{RIVAL_FOUNDER} · {RIVAL_NAME}</strong><br />“Yıllar önce aynı masada bordro kapatırdık. Şimdi aynı müşterilerle görüşeceğiz demek.”</p>}
            {level === 5 && <p><strong>{RIVAL_FOUNDER}</strong><br />“Genel Merkez’in hayırlı olsun. İK Direktörleri Zirvesi’nde karşılaşırız. Bu kez masada ikimizin de adı olacak.”</p>}
            {opened.length > 0 && <div className="movein-incentives">
              <strong>Bu katta açılan teşvikler</strong>
              <ul>{opened.map((id) => <li key={id}>{INCENTIVE_LABELS[id]}{id === 'kosgeb' && <small> · Krediler sekmesinden başvurulur</small>}</li>)}</ul>
              <small>Hepsi otomatiktir: şartlar sağlanınca her ay kendiliğinden uygulanır. Şartları İşletme sekmesindeki Teşvikler bölümünden izleyebilirsin.</small>
            </div>}
            <button type="button" onClick={onDone}>Tamam</button>
          </section>
        </div>
    </Dialog>
  )
}
