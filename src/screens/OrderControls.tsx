import './orders.css'

/** A 60 x 44 px switch (the standing orders and the overdraft card share it). */
export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`order-switch${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}>
      <span aria-hidden="true" />
    </button>
  )
}

/** A value changed by thumb: minus, the value, plus. Dimmed with its order. */
export function Stepper({ label, value, min, max, step, text, disabled, onChange }: { label: string; value: number; min: number; max: number; step: number; text: string; disabled: boolean; onChange: (value: number) => void }) {
  return (
    <div className="order-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`${label}: azalt`} disabled={disabled || value <= min} onClick={() => onChange(Math.max(min, value - step))}>−</button>
      <output aria-live="polite">{text}</output>
      <button type="button" aria-label={`${label}: artır`} disabled={disabled || value >= max} onClick={() => onChange(Math.min(max, value + step))}>+</button>
    </div>
  )
}

/** The same stepper for a value whose steps are not even (a loan amount): the caller says what a press does. */
export function AmountStepper({ label, text, canDecrease, canIncrease, onDecrease, onIncrease }: { label: string; text: string; canDecrease: boolean; canIncrease: boolean; onDecrease: () => void; onIncrease: () => void }) {
  return (
    <div className="order-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`${label}: azalt`} disabled={!canDecrease} onClick={onDecrease}>−</button>
      <output aria-live="polite">{text}</output>
      <button type="button" aria-label={`${label}: artır`} disabled={!canIncrease} onClick={onIncrease}>+</button>
    </div>
  )
}
