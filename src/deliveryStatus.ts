import { effect } from './decisionImpact'

export function deliveryStatus(late: boolean, complete: boolean, atRisk: boolean) {
  if (late) return effect('risk', 'loss', 'Gecikti')
  if (complete) return effect('status', 'gain', 'Teslim edildi')
  if (atRisk) return effect('schedule', 'caution', 'Gecikme riski')
  return effect('schedule', 'neutral', 'Planlandı')
}
