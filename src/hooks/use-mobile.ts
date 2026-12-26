import * as React from "react"

const MOBILE_BREAKPOINT = 768

// Außen-System matchMedia via useSyncExternalStore abonnieren –
// ersetzt das frühere useState+useEffect-Muster mit synchronem
// setState-Aufruf im Effect (react-hooks/set-state-in-effect).
function subscribe(callback: () => void) {
  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
  mql.addEventListener("change", callback)
  return () => mql.removeEventListener("change", callback)
}

export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.innerWidth < MOBILE_BREAKPOINT,
    () => false,
  )
}
