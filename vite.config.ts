import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Serves POST /api/assistant (server/assistant.ts) from `npm run dev` and `npm run preview`, so the
 * Assistant's live Claude replies work on localhost. The key comes from .env.local
 * (ANTHROPIC_API_KEY=…, git-ignored) and stays in this Node process; it is never sent to the browser.
 * Without a key the endpoint answers 503 and the app uses its scripted replies.
 */
// Just the parts of Node's request/response this middleware uses (the project has no Node types).
interface NodeReq extends AsyncIterable<Uint8Array> {
  method?: string
  headers: Record<string, string | string[] | undefined>
}
interface NodeRes {
  statusCode: number
  headersSent: boolean
  setHeader(name: string, value: string): void
  write(chunk: Uint8Array): void
  end(): void
}

function assistantApi(): Plugin {
  let apiKey: string | undefined
  const handle = async (req: NodeReq, res: NodeRes, next: () => void) => {
    if (req.method !== 'POST' && req.method !== 'GET') return next()
    try {
      const { handleAssistant } = await import('./server/assistant')
      const chunks: Uint8Array[] = []
      for await (const chunk of req) chunks.push(chunk)
      const body = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
      chunks.reduce((at, c) => (body.set(c, at), at + c.length), 0)
      const headers = new Headers()
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
      const request = new Request(`http://${req.headers.host ?? 'localhost'}/api/assistant`, req.method === 'GET' ? { method: 'GET', headers } : { method: 'POST', headers, body })
      const response = await handleAssistant(request, apiKey)
      res.statusCode = response.status
      response.headers.forEach((value, key) => res.setHeader(key, value))
      if (response.body) {
        const reader = response.body.getReader()
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          res.write(value)
        }
      }
      res.end()
    } catch {
      if (!res.headersSent) res.statusCode = 500
      res.end()
    }
  }
  return {
    name: 'masa7a-assistant-api',
    configResolved(config) {
      apiKey = loadEnv(config.mode, config.envDir || config.root, '').ANTHROPIC_API_KEY || undefined
    },
    configureServer(server) {
      server.middlewares.use('/api/assistant', (req, res, next) => void handle(req as unknown as NodeReq, res as unknown as NodeRes, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/assistant', (req, res, next) => void handle(req as unknown as NodeReq, res as unknown as NodeRes, next))
    },
  }
}

// base: './' keeps the build portable: it works on Cloudflare Pages, from `npm run preview`,
// or opened from a USB stick at the expo.
export default defineConfig({
  base: './',
  plugins: [
    assistantApi(),
    react(),
    tailwindcss(),
    // Installable, offline-first app for the expo iPhone. The phone must open the HTTPS site
    // once (and the installed app once) while online; after that everything is precached.
    VitePWA({
      registerType: 'autoUpdate',
      // Registered from src/main.tsx (registerSW), which reloads the page when a new version takes over.
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png', 'logos/*.svg'],
      manifest: {
        name: 'Masa7a · Alpha prototype',
        short_name: 'Masa7a',
        description: 'Idle space, revived. Book idle spaces in the Eastern Province by the hour.',
        lang: 'en',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#F5F7FC',
        background_color: '#0B1240',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // vite-plugin-pwa precaches only js/css/html by default: add images, fonts, 360° tours
        // (public/tours/**) and 3D models, or the offline demo shows broken images.
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,avif,woff2,ttf,json,glb,usdz}'],
        // Workbox skips files over 2 MiB by default; panoramas are larger.
        maximumFileSizeToCacheInBytes: 30 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Explore map (5 Dec): OpenFreeMap styles, tiles, fonts and sprites the phone has shown are
        // kept, so a rehearsal at the venue warms the map for offline use. OpenFreeMap's terms allow
        // caching (up to 3,000 tiles / 50 MB); tile.openstreetmap.org is never cached or prefetched.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://tiles.openfreemap.org' && url.pathname.startsWith('/styles/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'map-styles', expiration: { maxEntries: 20, maxAgeSeconds: 30 * 24 * 3600 }, cacheableResponse: { statuses: [200] } },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://tiles.openfreemap.org',
            handler: 'CacheFirst',
            options: { cacheName: 'map-tiles', expiration: { maxEntries: 2000, maxAgeSeconds: 30 * 24 * 3600 }, cacheableResponse: { statuses: [200] } },
          },
        ],
        skipWaiting: true,
        clientsClaim: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  // Always revalidate, so the demo laptop never shows an old cached build after a rebuild.
  preview: { headers: { 'Cache-Control': 'no-cache' } },
})
