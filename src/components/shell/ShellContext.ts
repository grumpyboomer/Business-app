import { createContext, useContext } from 'react'
import type { MotionValue } from 'motion/react'

/** Internal API between AppShell and its page frames. Tracks use PageChrome hooks instead. */
export interface ShellApi {
  /** Tab-scoped back: pops within the tab, or goes to the screen's parent after a deep link. */
  goBack: (options?: { instant?: boolean }) => void
  /** True when the previous history entry is in the same tab. */
  canPop: (pathname: string) => boolean
  setTabBarVisible: (visible: boolean) => void
  registerScroller: (el: HTMLDivElement | null) => void
  /** Edge-swipe progress in px (0 = idle) and the title of the screen underneath. */
  swipeX: MotionValue<number>
  setSwipeUnderlay: (title: string | null) => void
  previousPath: (pathname: string) => string
  edgeSwipe: boolean
}

export const ShellContext = createContext<ShellApi | null>(null)

export function useShell(): ShellApi {
  const shell = useContext(ShellContext)
  if (!shell) throw new Error('useShell must be used inside <AppShell>')
  return shell
}
