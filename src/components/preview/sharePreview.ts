import { SPARKLE_PATH } from '../ai/Sparkle'

/**
 * Share an AI set-up preview with its "AI preview" watermark burned into the image
 * (D §5.2 C5: no unlabelled image ever leaves the app). Falls back to sharing text only.
 */
export type ShareResult = 'shared' | 'text' | 'cancelled' | 'unsupported'

export async function sharePreview({ src, title, text }: { src: string; title: string; text: string }): Promise<ShareResult> {
  if (typeof navigator === 'undefined' || !navigator.share) return 'unsupported'
  try {
    const file = await watermarked(src)
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, text })
      return 'shared'
    }
    await navigator.share({ title, text })
    return 'text'
  } catch (err) {
    return (err as DOMException)?.name === 'AbortError' ? 'cancelled' : 'unsupported'
  }
}

/** Brand tokens from tokens.css (no raw colours in code). */
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

async function watermarked(src: string): Promise<File | null> {
  const ink = token('--sr-ink')
  const cloud = token('--sr-cloud')
  const img = new Image()
  img.src = src
  await img.decode()
  const w = Math.min(img.naturalWidth, 1600)
  const h = Math.round((img.naturalHeight / img.naturalWidth) * w)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(img, 0, 0, w, h)
  const s = w / 1000
  // Bottom band with the disclosure line.
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.72
  ctx.fillRect(0, h - 44 * s, w, 44 * s)
  ctx.globalAlpha = 1
  ctx.fillStyle = cloud
  ctx.font = `600 ${17 * s}px "DM Sans", sans-serif`
  ctx.textBaseline = 'middle'
  ctx.fillText('Masa7a alpha · AI set-up preview, not a photo of a real space', 18 * s, h - 22 * s)
  // Sparkle "preview" pill, top right, large (the sparkle stands for "AI" in the app since 4 Dec).
  const label = 'PREVIEW'
  ctx.font = `700 ${22 * s}px "DM Sans", sans-serif`
  const icon = 24 * s
  const tw = ctx.measureText(label).width + icon + 8 * s
  const pw = tw + 36 * s
  const ph = 44 * s
  const x = w - pw - 18 * s
  const y = 18 * s
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.8
  ctx.beginPath()
  ctx.roundRect(x, y, pw, ph, ph / 2)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = cloud
  ctx.save()
  ctx.translate(x + 18 * s, y + (ph - icon) / 2)
  ctx.scale(icon / 14, icon / 14)
  ctx.translate(-5, -3)
  ctx.fill(new Path2D(SPARKLE_PATH))
  ctx.restore()
  ctx.fillText(label, x + 18 * s + icon + 8 * s, y + ph / 2)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88))
  return blob ? new File([blob], 'masa7a-ai-preview.jpg', { type: 'image/jpeg' }) : null
}
