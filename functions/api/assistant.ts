import { handleAssistant } from '../../server/assistant'

/**
 * Cloudflare Pages Function for /api/assistant (see server/assistant.ts).
 * The key is a Pages secret: Cloudflare dashboard → masa7a-iphone → Settings → Variables and
 * Secrets → add ANTHROPIC_API_KEY (type Secret). It is never part of the built app.
 */
type Context = { request: Request; env: { ANTHROPIC_API_KEY?: string } }

export const onRequestPost = (context: Context) => handleAssistant(context.request, context.env.ANTHROPIC_API_KEY)
export const onRequestGet = (context: Context) => handleAssistant(context.request, context.env.ANTHROPIC_API_KEY)
