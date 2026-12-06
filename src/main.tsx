import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import PhoneFrameHost from './components/shell/PhoneFrame'
import { FRAME_MEDIA, isFramed, isStandalone, shouldHostFrame } from './lib/device'
import { JourneyProvider } from './state/JourneyContext'
import './styles/index.css'
import './styles/editorial.css'

const html = document.documentElement
const root = createRoot(document.getElementById('root')!)

if (shouldHostFrame()) {
  // Laptop: draw a generic phone (iPhone 12 size) and run the app inside it in an iframe.
  html.classList.add('frame-host')
  root.render(
    <StrictMode>
      <PhoneFrameHost />
    </StrictMode>,
  )
} else {
  // Phone, Home Screen app, narrow window, or the app inside the laptop frame.
  html.classList.add('app')
  if (isFramed()) html.dataset.frame = ''
  // HashRouter: URLs look like /#/space/rakah-warehouse. No server rewrites needed, so the same
  // static build works on Cloudflare Pages, from `npm run preview`, and offline.
  root.render(
    <StrictMode>
      <HashRouter>
        <JourneyProvider>
          <App />
        </JourneyProvider>
      </HashRouter>
    </StrictMode>,
  )
  // Installed app: ask the browser to keep the offline cache (iOS grants it by heuristics).
  if (isStandalone()) void navigator.storage?.persist?.()
}

// A top-level window that crosses the phone/laptop width switches between frame and full screen.
if (!isFramed() && !isStandalone()) {
  window.matchMedia(FRAME_MEDIA).addEventListener('change', () => {
    if (new URLSearchParams(window.location.search).get('frame') !== '0') window.location.reload()
  })
}

// New versions replace the old one at once (5 Dec, Baraa saw a stale build): the service worker
// takes over as soon as it has the changed files, and this page reloads into the new version.
// It checks for one on every launch and whenever the app comes back to the screen.
// The window inside the laptop frame leaves this to the outer page, so it is not reloaded twice.
if (!isFramed()) {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      if (!reg) return
      const check = () => {
        if (navigator.onLine) void reg.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
      window.setInterval(check, 15 * 60 * 1000)
    },
  })
}
