import {
  isAuthRetryableFetchError,
  type EmailOtpType,
  type Session,
} from '@supabase/supabase-js'
import { getSupabaseClient } from '@/services/supabase'

const recoveryKey = 'portal-uce:recovery-session'
const sessionKey = 'portal-uce:known-session'
let recoverySession: string | null = null

function readFlag(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeFlag(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    // Session access remains governed by the SDK and the in-memory state.
  }
}

function sessionIdentifier(session: Session) {
  try {
    const payload = session.access_token
      .split('.')[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/')
    const { session_id } = JSON.parse(atob(payload))
    if (typeof session_id === 'string') return session_id
  } catch {
    // The fallback remains scoped to the current account.
  }
  return session.user.id
}

export function markRecovery(session: Session) {
  recoverySession = sessionIdentifier(session)
  writeFlag(recoveryKey, recoverySession)
}

export function isRecovery(session: Session) {
  const id = sessionIdentifier(session)
  return (readFlag(recoveryKey) ?? recoverySession) === id
}

export function recordSession(present: boolean) {
  writeFlag(sessionKey, present ? '1' : null)
  if (!present) {
    recoverySession = null
    writeFlag(recoveryKey, null)
  }
}

export function hadSession() {
  return readFlag(sessionKey) === '1'
}

export function isConnectionError(error: unknown) {
  return (
    isAuthRetryableFetchError(error) ||
    error instanceof TypeError ||
    (typeof error === 'object' &&
      error !== null &&
      'status' in error &&
      (error.status === 0 ||
        (typeof error.status === 'number' && error.status >= 500)))
  )
}

export function authErrorCode(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error
    ? error.code
    : undefined
}

export const connectionMessage =
  'Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.'

type LinkType = Extract<EmailOtpType, 'email' | 'invite' | 'recovery'>
const pendingLinks = new Map<string, Promise<void>>()

export function verifyEmailLink(token: string, type: LinkType) {
  const key = `${type}:${token}`
  const existing = pendingLinks.get(key)
  if (existing) return existing

  const request = (async () => {
    const { data, error } = await getSupabaseClient().auth.verifyOtp({
      token_hash: token,
      type,
    })
    if (error) throw error
    if (!data.session) throw new Error('A verificação não criou uma sessão.')
  })()
  pendingLinks.set(key, request)
  const clear = () => pendingLinks.delete(key)
  void request.then(clear, clear)
  return request
}
