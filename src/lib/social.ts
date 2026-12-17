import type { SocialKey } from '../api/restaurant'

interface Social {
  key: SocialKey
  label: string
  placeholder: string
  /** Sites this link may be on, and where a typed username goes. A website has neither. */
  hosts?: string[]
  base?: string
}

export const socials: Social[] = [
  { key: 'instagramUrl', label: 'Instagram', placeholder: '@yourkitchen', hosts: ['instagram.com'], base: 'https://www.instagram.com/' },
  { key: 'facebookUrl', label: 'Facebook', placeholder: 'Page name or link', hosts: ['facebook.com', 'fb.com', 'fb.me'], base: 'https://www.facebook.com/' },
  { key: 'whatsAppUrl', label: 'WhatsApp', placeholder: '080 1234 5678', hosts: ['wa.me', 'whatsapp.com'] },
  { key: 'tikTokUrl', label: 'TikTok', placeholder: '@yourkitchen', hosts: ['tiktok.com'], base: 'https://www.tiktok.com/@' },
  { key: 'twitterUrl', label: 'X (Twitter)', placeholder: '@yourkitchen', hosts: ['x.com', 'twitter.com'], base: 'https://x.com/' },
  { key: 'websiteUrl', label: 'Website', placeholder: 'yourkitchen.com' },
]

/** Turns what the owner typed (a link, a username or a WhatsApp number) into a link. Null when empty, undefined when it can't be one. */
export function toLink({ key, hosts, base }: Social, typed: string): string | null | undefined {
  const text = typed.trim()
  if (!text) return null
  if (key === 'whatsAppUrl' && /^\+?[\d\s()-]+$/.test(text)) {
    const digits = text.replace(/\D/g, '').replace(/^(234|0)/, '')
    return digits.length === 10 ? `https://wa.me/234${digits}` : undefined
  }
  const url = asUrl(text)
  if (url && (!hosts || hosts.some((h) => url.hostname === h || url.hostname.endsWith('.' + h)))) return hosts && url.pathname === '/' && !url.search ? undefined : url.href
  const name = text.replace(/^@/, '')
  return base && /^[\w.-]+$/.test(name) ? base + name : undefined
}

function asUrl(text: string) {
  if (/^[a-z][a-z\d+.-]*:/i.test(text) && !/^https?:\/\//i.test(text)) return
  try {
    const url = new URL(/^https?:/i.test(text) ? text : 'https://' + text)
    return /\.[a-z]{2,}$/i.test(url.hostname) && !url.username ? url : undefined
  } catch {
    return
  }
}
