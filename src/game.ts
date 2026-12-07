/**
 * Payroll Tycoon - pure domain rules. The implementation lives in ./game/*; this file is the public entry point.
 *
 * All money values are integer "smallest units" (100 units = 1 displayed unit).
 * Every exported operation is pure and returns JSON-safe data.
 */
export * from './game/money'
export * from './game/state'
export * from './game/reducer'
export * from './game/selectors'
export * from './game/validate'
