import { useCallback, useEffect, useState } from 'react'

const KEY = 'messmate-theme' // 'light' | 'dark' | 'system'

const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches

function readStoredMode() {
  if (typeof localStorage === 'undefined') return 'system'
  const val = localStorage.getItem(KEY)
  if (val === 'light' || val === 'dark' || val === 'system') return val
  return 'system'
}

export function useTheme() {
  const [mode, setMode] = useState(readStoredMode)
  const [systemDark, setSystemDark] = useState(systemPrefersDark)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setSystemDark(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  const theme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      if (mode === 'system') {
        localStorage.setItem(KEY, 'system')
      } else {
        localStorage.setItem(KEY, mode)
      }
    } catch {
      /* Ignore storage quota errors */
    }
  }, [mode, theme])

  const setTheme = useCallback((next) => {
    if (next === 'light' || next === 'dark' || next === 'system') {
      setMode(next)
    }
  }, [])

  const toggle = useCallback(() => {
    setMode((curr) => {
      const resolved = curr === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : curr
      return resolved === 'dark' ? 'light' : 'dark'
    })
  }, [])

  return { theme, mode, setTheme, toggle }
}
