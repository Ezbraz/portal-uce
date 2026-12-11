export function isSupabasePublishableKey(value: string): boolean {
  return /^sb_publishable_[A-Za-z0-9_-]+$/.test(value)
}
