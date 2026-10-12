// Embedding a YouTube video player on the consent page.
//
// Keep youtubeVideoId in step with `youtube_video_id` in
// packages/python/port/api/d3i_props.py, which validates the same URLs in the
// platform config.

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/
const HOSTS = new Set(['youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'youtu.be'])

/** The video id of a YouTube watch, short (youtu.be), embed or shorts URL; null for anything else. */
export function youtubeVideoId (url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }
  const host = parsed.hostname.replace(/^www\./, '')
  if (!['http:', 'https:'].includes(parsed.protocol) || !HOSTS.has(host)) return null

  let candidate = ''
  if (host === 'youtu.be') {
    candidate = parsed.pathname.replace(/^\//, '').split('/')[0]
  } else if (parsed.pathname === '/watch') {
    candidate = parsed.searchParams.get('v') ?? ''
  } else {
    const parts = parsed.pathname.replace(/^\/|\/$/g, '').split('/')
    if (parts.length >= 2 && ['embed', 'shorts'].includes(parts[0])) candidate = parts[1]
  }
  return VIDEO_ID.test(candidate) ? candidate : null
}

// youtube-nocookie.com is YouTube's privacy-enhanced embed: the same player,
// without tracking cookies until the video is played.
export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com'

/** Embed URL for a video id; enablejsapi lets the page pause it with postMessage. */
export function youtubeEmbedUrl (videoId: string): string {
  return `${YOUTUBE_EMBED_ORIGIN}/embed/${videoId}?enablejsapi=1&rel=0`
}

/** Pause a player embedded with youtubeEmbedUrl. */
export function pauseYoutube (frame: HTMLIFrameElement | null): void {
  frame?.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
    YOUTUBE_EMBED_ORIGIN
  )
}
