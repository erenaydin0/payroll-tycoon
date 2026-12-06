export type ImpactKind = 'cash' | 'capacity' | 'morale' | 'risk' | 'schedule' | 'people' | 'reputation' | 'payroll' | 'status'
export type ImpactTone = 'gain' | 'loss' | 'caution' | 'neutral'

export interface DecisionEffect {
  kind: ImpactKind
  tone: ImpactTone
  text: string
}

export function effect(kind: ImpactKind, tone: ImpactTone, text: string): DecisionEffect {
  return { kind, tone, text }
}
