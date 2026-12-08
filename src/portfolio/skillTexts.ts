/** What each skill is called and does (card texts): only the card, hiring and create screens read them, so they stay out of card.ts the startup path shares. */
import { ACCURACY_STEP, COMMUNICATION, LEADERSHIP, REGULATION_STEP, SPEED_PERCENT, STAMINA_PERCENT, type SkillId } from './card'

export const SKILLS: Record<SkillId, { label: string; does: string }> = {
  speed: { label: 'Hız', does: `Kapasite: 7’nin üstünde her puan +%${SPEED_PERCENT}, altında −%${SPEED_PERCENT}.` },
  accuracy: { label: 'Doğruluk', does: `Hata payı: 7’nin üstünde her ${ACCURACY_STEP} puan −1.` },
  stamina: { label: 'Dayanıklılık', does: `Mesai, yoğunluk ve gecikmede moral kaybı: 7’nin üstünde her puan −%${STAMINA_PERCENT}.` },
  communication: { label: 'İletişim', does: `Ekip ortalaması ${COMMUNICATION.good} ve üstünde müşteri memnuniyeti ayda +1, ${COMMUNICATION.great} ve üstünde +2.` },
  regulation: { label: 'Mevzuat', does: `Hata payı: 7’nin üstünde her ${REGULATION_STEP} puan −1.` },
  leadership: { label: 'Liderlik', does: `4. kattan, Takım lideri ya da Usta iken ${LEADERSHIP.good} ve üstünde herkese ayda +1 moral, ${LEADERSHIP.great} ve üstünde +2.` },
}
