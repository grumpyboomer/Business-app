import pannellumUrl from 'pannellum/build/pannellum.js?url'
import 'pannellum/build/pannellum.css'

/**
 * Pannellum 2.5.7 (MIT), bundled locally so the tour works offline. It is a classic script that
 * sets window.pannellum; we load it once from the build and type the parts we use.
 */
export interface PannellumViewer {
  destroy(): void
  loadScene(sceneId: string, pitch?: number | 'same', yaw?: number | 'same', hfov?: number | 'same'): void
  getScene(): string
  lookAt(pitch?: number, yaw?: number, hfov?: number, animated?: boolean | number, callback?: () => void): PannellumViewer
  getYaw(): number
  getPitch(): number
  getHfov(): number
  setHfov(hfov: number, animated?: boolean | number): PannellumViewer
  stopAutoRotate(): PannellumViewer
  startAutoRotate(speed?: number, pitch?: number): PannellumViewer
  stopMovement(): void
  isLoaded(): boolean
  resize(): void
  isOrientationSupported(): boolean
  startOrientation(): void
  stopOrientation(): void
  isOrientationActive(): boolean
  on(event: string, listener: (...args: unknown[]) => void): PannellumViewer
  off(event?: string, listener?: (...args: unknown[]) => void): PannellumViewer
}

declare global {
  interface Window {
    pannellum?: { viewer(container: HTMLElement, config: Record<string, unknown>): PannellumViewer }
  }
}

let scriptLoading: Promise<void> | null = null

export function loadPannellum(): Promise<void> {
  if (window.pannellum) return Promise.resolve()
  scriptLoading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = pannellumUrl
    s.onload = () => resolve()
    s.onerror = () => {
      scriptLoading = null
      reject(new Error('Could not load the 360° viewer'))
    }
    document.head.appendChild(s)
  })
  return scriptLoading
}

/** Narrow portrait phones see a slimmer slice: a smaller horizontal field of view looks natural there. */
export function defaultHfov(el: HTMLElement | null): number {
  if (!el) return 90
  const { width, height } = el.getBoundingClientRect()
  return width / Math.max(1, height) < 0.8 ? 72 : 100
}
