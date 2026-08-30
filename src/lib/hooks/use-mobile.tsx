import * as React from "react"

/**
 * The dashboard docks its sidebar only from `lg` up. Below that the sidebar is
 * an off-canvas sheet, so tablets in portrait (768–1023px) get the full
 * viewport width for content instead of ~510px next to a 256px rail.
 * Keep this in sync with the `lg:` variants in `components/ui/sidebar.tsx`.
 */
const MOBILE_BREAKPOINT = 1024

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    mql.addEventListener("change", onChange)
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return !!isMobile
}
