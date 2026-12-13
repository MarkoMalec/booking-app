import * as React from "react"
import { createContext, useContext, useRef } from "react"

/**
 * A controlled dialog's `open` prop, as the page passed it. Base UI copies it
 * into its own state one render later, so on close the page's state (often a
 * cleared form) arrives one render before the popup learns it is closing.
 */
const ControlledOpenContext = createContext<boolean | undefined>(undefined)

export function ControlledOpen({
  open,
  children,
}: {
  open: boolean | undefined
  children: React.ReactNode
}) {
  return (
    <ControlledOpenContext.Provider value={open}>
      {children}
    </ControlledOpenContext.Provider>
  )
}

/**
 * While a popup animates out, keep showing what it showed when it closed.
 * Pages often clear their form state on close (`setForm(null)`), which would
 * otherwise empty the dialog mid-fade and make it collapse and jump.
 */
export function ClosingSnapshot({
  open,
  children,
}: {
  /** The popup's own open state, for dialogs the page does not control. */
  open: boolean
  children: React.ReactNode
}) {
  const controlled = useContext(ControlledOpenContext)
  const last = useRef(children)
  // eslint-disable-next-line react-hooks/refs -- a render-time snapshot is the point
  if (controlled ?? open) last.current = children
  // eslint-disable-next-line react-hooks/refs
  return last.current
}
