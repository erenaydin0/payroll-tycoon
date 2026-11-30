# PT-P0-02 UI API note

This note describes the actual exports of `src/game.ts` and `src/save.ts`. UI
code owns rendering, save timing and player input. The domain reducer never
writes to storage and never mutates its input.

## Game constants (`src/game.ts`)

| Export | Value / meaning |
| --- | --- |
| `CURRENCY` | `{ code: 'OYB', name: 'oyun birimi', minorUnitsPerMajor: 100 }` |
| `CLIENT` | `{ id: 'client-mavi-firin', name: 'Mavi Fırın' }` |
| `INVOICE_AMOUNT` | `150000` smallest units |
| `MONTHLY_RENT` | `35000` |
| `FOUNDER_MONTHLY_EXPENSE` | `45000` |
| `MONTHLY_EXPENSES` | `80000` |
| `STARTING_CASH` | `500000` |
| `PAYROLL_WORKSHEET` | `{ basePay: 300000, bonus: 25000, deductions: 40000, net: 285000 }` |
| `DOCUMENT_ISSUES` | UI options: `missing-signature`, `old-address`, `missing-stamp` |
| `CORRECT_DOCUMENT_ISSUE_ID` | `'missing-signature'` |
| `CALCULATION_OPTIONS` | `[275000, 285000, 315000]` |
| `CORRECT_NET` | `285000` |
| `PHASES` | `offer`, `documents`, `calculation`, `approval`, `collection`, `report` |

The payroll worksheet is a fictional employee example. It is **not** a cash
payment from the player. The first clean month goes from `500000` to `570000`
cash (invoice `+150000`, rent/founder expenses `-80000`).

`formatMoney(minorUnits)` returns a Turkish display string such as
`5.700,00 oyun birimi`. It does no domain calculation.

## State (`GameState`)

```ts
interface GameState {
  month: number
  phase: 'offer' | 'documents' | 'calculation' | 'approval' | 'collection' | 'report'
  cash: number
  monthStartingCash: number
  client: { id: string; name: string }
  invoice: { id: string; amount: number; paid: boolean }
  payroll: {
    id: string
    employeeName: string
    worksheet: { basePay: number; bonus: number; deductions: number; net: number }
    documentIssue: 'missing-signature' | null
    calculatedNet: number | null
    approved: boolean
  }
  reports: MonthReport[]
  feedback: GameFeedback | null
}

interface MonthReport {
  month: number
  invoiceId: string
  payrollId: string
  income: number
  rentExpense: number
  founderExpense: number
  expenses: number
  net: number
  startingCash: number
  endingCash: number
}

interface GameFeedback {
  kind: 'info' | 'success' | 'warning' | 'error'
  code: string
  message: string // short Turkish text, ready to display
}
```

Money values are safe integers. `invoice.id` is `invoice-m{month}` and
`payroll.id` is `payroll-m{month}`. `NEXT_MONTH` creates new identities and
resets `documentIssue`, `calculatedNet` and `approved` while preserving cash
and every past report.

`createInitialState()` returns a fresh month-1 state with cash `500000`.

## Reducer

```ts
gameReducer(state: GameState, action: GameAction): GameState
```

Use directly with `useReducer(gameReducer, undefined, createInitialState)`.
Actions are exact discriminated unions:

| Action | Payload | Valid phase and result |
| --- | --- | --- |
| `ACCEPT_CLIENT` | none | `offer` -> `documents` |
| `CHECK_DOCUMENTS` | `{ issueId: string }` | `documents` -> `calculation` only when `issueId === 'missing-signature'` |
| `CALCULATE` | `{ net: number }` | `calculation` -> `approval` only when `net === 285000` |
| `APPROVE_PAYROLL` | none | `approval` -> `collection` |
| `COLLECT_PAYMENT` | none | `collection`, unpaid -> adds `150000` once, sets `invoice.paid = true`; stays in `collection` |
| `CLOSE_MONTH` | none | `collection`, paid -> deducts `80000` once and enters `report` |
| `NEXT_MONTH` | none | `report` with a current report -> fresh `offer` for the next month |

Wrong document/calculation choices stay in the same phase, change no money and
set `feedback.kind = 'error'` with a correction message. Illegal, out-of-order
and repeated actions change no money or progress. Repeated `COLLECT_PAYMENT`,
`CLOSE_MONTH` and `NEXT_MONTH` are safe no-ops. `CLOSE_MONTH` is rejected before
collection. The report phase is reachable only through a valid close.

Important feedback codes: `INVALID_PHASE`, `WRONG_DOCUMENT`,
`WRONG_CALCULATION`, `INVALID_PAYLOAD`, `PAYMENT_REQUIRED`, `ALREADY_PAID`,
`ALREADY_CLOSED`, `CASH_MISMATCH`, `AMOUNT_OVERFLOW`, `MONTH_OVERFLOW`,
`REPORT_REQUIRED`. Display `feedback.message`; the UI does not need to branch
on the code for the basic flow.

Negative cash is valid, including a closed month with negative cash. Do not
clamp money in the UI.

## Save API (`src/save.ts`)

```ts
interface SaveStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const SAVE_STORAGE_KEY = 'payroll-tycoon.save'
const SAVE_VERSION = 1
const MAX_RESTORE_POINTS = 3

saveGame(storage: SaveStorage, state: GameState): SaveResult
loadGame(storage: SaveStorage): LoadResult
exportGameJson(state: GameState, restorePoints?: readonly GameState[]): ExportResult
importGameJson(json: string): LoadResult
```

`localStorage` can be passed directly because it implements the two storage
methods. Unit tests use a plain in-memory object; no browser is required.

### Result shapes

```ts
type SaveResult =
  | { ok: true; restorePoints: GameState[] }
  | { ok: false; error: { code: SaveErrorCode; message: string } }

type ExportResult =
  | { ok: true; json: string }
  | { ok: false; error: { code: SaveErrorCode; message: string } }

type LoadResult =
  | {
      ok: true
      state: GameState
      restorePoints: GameState[] // newest first, at most 3, excludes state
      warnings: { code: SaveWarningCode; message: string }[]
      recovered: boolean
    }
  | {
      ok: false
      error: { code: SaveErrorCode; message: string }
      restorePoints: GameState[]
    }
```

Error codes: `NO_SAVE`, `STORAGE_READ_FAILED`, `STORAGE_WRITE_FAILED`,
`INVALID_STATE`, `INVALID_SAVE`, `INVALID_JSON`, `UNSUPPORTED_VERSION`,
`NOT_RECOVERABLE`. Warning codes: `RECOVERED_FROM_HISTORY`,
`SKIPPED_INVALID_RESTORE_POINT`, `TRUNCATED_RESTORE_POINTS`. Messages are
Turkish and safe to display.

### Storage behaviour

- One versioned JSON payload holds `current` plus at most three
  `restorePoints` (newest first).
- Each successful `saveGame` moves the previous valid current state into the
  newest restore point, removes duplicates and keeps three.
- Call `saveGame` after meaningful transitions (`ACCEPT_CLIENT`, correct
  document choice, correct calculation, approval, collection, close, next
  month), not for animations or every render. A wrong-answer feedback update
  does not need a save.
- `saveGame` validates the state before writing. It never mutates the input.
  A failed read or write returns an error and leaves the previous stored JSON
  value in place. It also refuses to overwrite a payload from an unsupported
  save version.
- `loadGame` never dispatches actions, never replays collection/expenses and
  never resets data. It validates the whole payload. Invalid history entries
  are skipped with a warning. If the current state is invalid but history has
  a valid point, the newest valid point is returned with `recovered: true`
  and a Turkish `RECOVERED_FROM_HISTORY` warning. If nothing is valid, it
  returns a failure; the stored value is untouched.
- `exportGameJson` produces a player-downloadable JSON backup containing the
  current state and up to three restore points. It rejects any invalid restore
  point rather than exporting it. `importGameJson` applies the same validation
  and recovery rules and does not write to storage by itself.

### UI integration outline

1. On start, call `loadGame(window.localStorage)`. If `ok`, use `state`; show
   `warnings[].message` when `recovered` or when history entries were skipped.
   If `NO_SAVE`, call `createInitialState()`.
2. After a meaningful successful reducer transition, call
   `saveGame(window.localStorage, state)`. If saving fails, keep playing and
   show the returned Turkish error; do not clear local data.
3. Show `state.feedback.message` near the active task. Use the document and
   calculation constants for option buttons; pass the selected ID/value in the
   action payload.
4. Offer `restorePoints` from the last successful load/save. Selecting one
   means making that state current in the UI and calling `saveGame` with it.
5. Export with `exportGameJson(currentState, restorePoints)` and offer the
   returned string as a `.json` download. Import with `importGameJson(text)`;
   only replace the current state after `ok: true`.

No server, clock, network or additional runtime dependency is involved.
