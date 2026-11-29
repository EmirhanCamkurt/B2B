import { useEffect, useState } from 'react'

/** Whole seconds left until deadlineAt (ms since epoch); null when there is no deadline. */
export function useCountdown(deadlineAt) {
  const calc = () => (deadlineAt ? Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)) : null)
  const [left, setLeft] = useState(calc)
  useEffect(() => {
    setLeft(calc())
    if (!deadlineAt) return undefined
    const id = setInterval(() => setLeft(calc()), 250)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadlineAt])
  return left
}
