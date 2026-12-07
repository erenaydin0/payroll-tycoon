import { tl } from '../format'
import { RIVAL_FOUNDER, RIVAL_NAME } from '../lateGame'
import { OFFICE_NAMES, TEKIN_SALARY } from '../portfolio'
import Dialog from './Dialog'

/** The welcome card of a new office, with Tekir Abi's and the rival's lines. */
export default function MoveInDialog({ level, tekin, onClose, onDone }: { level: 2 | 3 | 4 | 5; tekin: boolean; onClose: () => void; onDone: () => void }) {
  return (
    <Dialog className="sheet" role="dialog" label="Yeni ofis" backdropClass="sheet-backdrop" onClose={onClose}>
        <div className="sheet-head"><h2>{OFFICE_NAMES[level]}</h2></div>
        <div className="sheet-body">
          <section className="sheet-section">
            {level === 2
              ? <p><strong>Tekir Abi</strong> kapıda, elinde çay tepsisi: “Hoş geldiniz! Ekip sekmesinden ilk elemanınızı işe alabilirsiniz. Beni de oradan işe alırsanız çaylar benden.” (aylık {tl(TEKIN_SALARY)})</p>
              : level === 3
              ? (tekin
                ? <p><strong>Tekir Abi</strong> camdan şehre bakıyor: “Garajdan buraya geldik, valla bravo. Artık daha geniş bir yerimiz var, çaylar yine benden. Büyük müşteriler artık kapını çalacak.”</p>
                : <p>Cam duvarlı yeni ofiste daha geniş bir yer var. Büyük müşteriler artık kapını çalacak. Çay için Tekir Abi'yi Ekip sekmesinden aylık {tl(TEKIN_SALARY)} maaşla işe alabilirsin.</p>)
              : level === 5
              ? <p>Genel Merkez’de Ekip sekmesinden departman yöneticileri atayabilirsin. Yazılım ofisine sahnenin yanındaki oklarla geçebilirsin.</p>
              : (tekin
                ? <p><strong>Tekir Abi</strong> sesini alçaltıyor: “Yönetim katı bu. Şu gözlüklü beyefendi Köksal Bey, dosyaları sadeleştirmekte üstüne yok; maaşı da ona göre. Çaylar yine benden.”</p>
                : <p>Yönetim katına hoş geldin. Şu gözlüklü beyefendi Köksal Bey: dosyaları sadeleştirmekte üstüne yok, maaşı da ona göre. Çay için Tekir Abi'yi Ekip sekmesinden aylık {tl(TEKIN_SALARY)} maaşla işe alabilirsin.</p>)}
            {level === 4 && <p><strong>{RIVAL_FOUNDER} · {RIVAL_NAME}</strong><br />“Yıllar önce aynı masada bordro kapatırdık. Şimdi aynı müşterilerle görüşeceğiz demek.”</p>}
            {level === 5 && <p><strong>{RIVAL_FOUNDER}</strong><br />“Genel Merkez’in hayırlı olsun. CHRO Summit’te karşılaşırız. Bu kez masada ikimizin de adı olacak.”</p>}
            <button type="button" onClick={onDone}>Tamam</button>
          </section>
        </div>
    </Dialog>
  )
}
