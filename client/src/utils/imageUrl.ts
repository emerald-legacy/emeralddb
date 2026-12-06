// The rounded corners of a printed card, as a share of its width / height. FFG scans have them
// baked in (on black), Emerald Legacy images are square-cut.
export const cardCorners = '4.5% / 3.2%'

/**
 * Rewrites HTTP image URLs to go through the backend proxy,
 * avoiding mixed content issues on HTTPS sites.
 */
export function getImageUrl(url: string | null | undefined): string {
  if (!url) {
    return ''
  }
  if (url.startsWith('http://')) {
    return `/api/image-proxy?url=${encodeURIComponent(url)}`
  }
  return url
}
