import { useEffect, useState } from 'react'

/** useState that survives a refresh mid-demo (sessionStorage). Never throws. */
export function useSessionState<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = sessionStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value))
    } catch { /* storage blocked */ }
  }, [key, value])
  return [value, setValue]
}

/** Clears the per-booking session keys once a booking is confirmed. */
export function clearSessionKeys(prefix: string) {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i)
      if (k?.startsWith(prefix)) sessionStorage.removeItem(k)
    }
  } catch { /* storage blocked */ }
}
