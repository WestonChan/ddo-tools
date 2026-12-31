import { useEffect, useState } from 'react'

export function useDebouncedValue<T>(latestValue: T, delayMs: number, resetKey?: unknown): T {
  const [applied, setApplied] = useState({ value: latestValue, resetKey })
  const hasReset = !Object.is(applied.resetKey, resetKey)
  if (hasReset) setApplied({ value: latestValue, resetKey })

  useEffect(() => {
    const timeoutId = setTimeout(
      () => setApplied({ value: latestValue, resetKey }),
      Math.max(delayMs, 0),
    )
    return () => clearTimeout(timeoutId)
  }, [latestValue, delayMs, resetKey])

  return hasReset ? latestValue : applied.value
}
