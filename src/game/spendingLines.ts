/**
 * Report and forecast line labels of the recurring spending. A copy of `SPENDING_LINE_LABELS` (portfolio/spending.ts)
 * so the month-close card, which is in the first-paint bundle, does not pull the whole spending selector in; a test
 * keeps the two equal.
 */
export const SPENDING_LINES = { benefits: 'Yan haklar', marketing: 'Pazarlama bütçesi' } as const
