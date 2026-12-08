/**
 * Small answer caches for the hot paths of a catch-up `TICK` (H1). The state is immutable, so an answer worked out from
 * the very same inputs (objects compared by identity) is the same answer; nothing here may change a result.
 */

/** Whether two lists hold the very same values (objects by identity). */
export const sameList = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, i) => v === b[i])

/**
 * The last answer per person id, with the inputs it was worked out from. A month close, a tea break or a purchase gives a
 * person a new object; the answer is worked out again only when one of its inputs changed.
 */
export function keptById<T>(): (id: string, inputs: unknown[], work: () => T) => T {
  const seen = new Map<string, { inputs: unknown[]; value: T }>()
  return (id, inputs, work) => {
    const last = seen.get(id)
    if (last && sameList(last.inputs, inputs)) return last.value
    const value = work()
    seen.set(id, { inputs, value })
    return value
  }
}
