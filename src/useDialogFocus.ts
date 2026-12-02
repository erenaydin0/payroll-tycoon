import { useEffect, useRef } from 'react'

// Open dialogs, innermost last: Escape only closes the top one.
const stack: symbol[] = []

/**
 * Dialog focus management: on mount, move focus into the dialog (the element with `data-autofocus`,
 * else the first button/heading); on unmount, restore focus to what had it before.
 * `onEscape` closes the dialog on Escape; leave it out for dialogs that require a choice.
 */
export function useDialogFocus<T extends HTMLElement>(onEscape?: () => void) {
  const ref = useRef<T>(null)
  const escape = useRef(onEscape)
  escape.current = onEscape
  useEffect(() => {
    const id = Symbol('dialog')
    stack.push(id)
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const node = ref.current
    const target = node?.querySelector<HTMLElement>('[data-autofocus]') ?? node
    target?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && escape.current && stack[stack.length - 1] === id) { event.stopPropagation(); escape.current() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(id), 1)
      if (previous && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  return ref
}
