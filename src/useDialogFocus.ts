import { useEffect, useRef } from 'react'

// Open dialogs, innermost last: Escape only closes the top one.
const stack: symbol[] = []

/**
 * Dialog focus management: on mount, move focus into the dialog (the element with `data-autofocus`,
 * else the first button/heading); on unmount, restore focus to what had it before.
 * Tab and Shift+Tab cycle inside the top dialog, so the page behind (bottom nav, buttons) cannot be reached.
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
      if (stack[stack.length - 1] !== id) return
      if (event.key === 'Escape' && escape.current) { event.stopPropagation(); escape.current() }
      if (event.key === 'Tab' && node) keepTabInside(node, event)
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

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function keepTabInside(node: HTMLElement, event: KeyboardEvent) {
  const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.getClientRects().length > 0)
  const active = document.activeElement
  if (items.length === 0) { event.preventDefault(); node.focus(); return }
  const first = items[0]
  const last = items[items.length - 1]
  const inside = active instanceof Node && node.contains(active)
  if (event.shiftKey && (!inside || active === first || active === node)) { event.preventDefault(); last.focus() }
  else if (!event.shiftKey && (!inside || active === last)) { event.preventDefault(); first.focus() }
}
