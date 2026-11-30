import { formatMoney } from './game'

/** 5.700,00 TL -> 5.700 TL (drops empty kuruş). */
export const tl = (minor: number): string => formatMoney(minor).replace(/,00 TL$/, ' TL')

/** Signed amount for statements: "+ 1.500 TL" / "− 450 TL". */
export const signedTl = (minor: number): string => `${minor < 0 ? '−' : '+'} ${tl(Math.abs(minor))}`
