export function isSupabasePublishableKey(value: string): boolean {
  return /^sb_publishable_[A-Za-z0-9_-]+$/.test(value)
}

export function isSupabasePublicUrl(value: string): boolean {
  try {
    const url = new URL(value)
    const localHttp =
      url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    return (
      (url.protocol === 'https:' || localHttp) &&
      url.pathname === '/' &&
      !url.username &&
      !url.password &&
      !value.includes('?') &&
      !value.includes('#')
    )
  } catch {
    return false
  }
}
