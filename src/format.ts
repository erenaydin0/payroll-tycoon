import { formatMoney } from './game'

/** Whole lira for the screen: 83.899,33 TL -> 83.899 TL. The game still counts in kuruş. */
export const tl = (minor: number): string => formatMoney(Math.round(minor / 100) * 100).replace(/,00 TL$/, ' TL')

/** Signed amount for statements: "+ 1.500 TL" / "− 450 TL". */
export const signedTl = (minor: number): string => `${minor < 0 ? '−' : '+'} ${tl(Math.abs(minor))}`
