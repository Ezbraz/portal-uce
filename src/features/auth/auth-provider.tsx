import type { Session } from '@supabase/supabase-js'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AuthContext,
  type AuthState,
  type Profile,
} from '@/features/auth/auth-context'
import {
  connectionMessage,
  hadSession,
  isConnectionError,
  isRecovery,
  markRecovery,
  recordSession,
} from '@/features/auth/auth-service'
import { getSupabaseClient } from '@/services/supabase'

type SessionState =
  | {
      status: 'initializing' | 'anonymous' | 'error'
      session: null
      expired?: boolean
      message?: string
    }
  | { status: 'signed-in' | 'recovery'; session: Session }
type ProfileResult = {
  token: string
  revision: number
  result: { profile: Profile | null } | { message: string }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionState, setSessionState] = useState<SessionState>({
    status: 'initializing',
    session: null,
  })
  const [profileResult, setProfileResult] = useState<ProfileResult>()
  const [sessionRevision, retrySession] = useState(0)
  const [profileRevision, retryProfile] = useState(0)
  const signingOut = useRef(false)

  useEffect(() => {
    let active = true
    let events = 0
    let knownSession = hadSession()
    let client: ReturnType<typeof getSupabaseClient>
    try {
      client = getSupabaseClient()
    } catch {
      // Defer the initial result consistently with the asynchronous SDK path.
      queueMicrotask(() => {
        if (active)
          setSessionState({
            status: 'error',
            session: null,
            message: 'O acesso à conta requer a configuração do Supabase.',
          })
      })
      return () => {
        active = false
      }
    }

    const accept = (session: Session | null) => {
      if (!active) return
      const expired = !session && knownSession && !signingOut.current
      knownSession = Boolean(session)
      recordSession(knownSession)
      if (!session) {
        setSessionState((current) => ({
          status: 'anonymous',
          session: null,
          expired:
            expired || (current.status === 'anonymous' && current.expired),
        }))
        return
      }
      const status = isRecovery(session) ? 'recovery' : 'signed-in'
      setSessionState((current) =>
        current.status === status &&
        current.session?.access_token === session.access_token
          ? current
          : { status, session },
      )
    }

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (!active || event === 'INITIAL_SESSION') return
      events += 1
      if (event === 'PASSWORD_RECOVERY' && session) markRecovery(session)
      accept(session)
    })

    const initialEvent = events
    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active || events !== initialEvent) return
        if (!error) accept(data.session)
        else if (isConnectionError(error))
          setSessionState({
            status: 'error',
            session: null,
            message: connectionMessage,
          })
        else accept(null)
      })
      .catch(() => {
        if (active && events === initialEvent)
          setSessionState({
            status: 'error',
            session: null,
            message: connectionMessage,
          })
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [sessionRevision])

  const session =
    sessionState.status === 'signed-in' ? sessionState.session : null
  useEffect(() => {
    if (!session || !session.user.email_confirmed_at) return
    const abort = new AbortController()
    void (async () => {
      const token = session.access_token
      try {
        const { data, error } = await getSupabaseClient()
          .from('profiles')
          .select('id, display_name, role, status')
          .eq('id', session.user.id)
          .abortSignal(abort.signal)
          .maybeSingle()
        if (abort.signal.aborted) return
        const denied = error?.code === '42501'
        setProfileResult({
          token,
          revision: profileRevision,
          result:
            error && !denied
              ? { message: connectionMessage }
              : { profile: data },
        })
      } catch {
        if (!abort.signal.aborted)
          setProfileResult({
            token,
            revision: profileRevision,
            result: { message: connectionMessage },
          })
      }
    })()
    return () => abort.abort()
  }, [session, profileRevision])

  useEffect(() => {
    if (!session) return
    const checkOnReturn = () => {
      if (document.visibilityState === 'visible')
        retryProfile((revision) => revision + 1)
    }
    document.addEventListener('visibilitychange', checkOnReturn)
    return () => document.removeEventListener('visibilitychange', checkOnReturn)
  }, [session])

  let state: AuthState
  if (sessionState.status === 'initializing')
    state = { status: 'initializing', session: null }
  else if (sessionState.status === 'anonymous')
    state = {
      status: 'anonymous',
      session: null,
      expired: Boolean(sessionState.expired),
    }
  else if (sessionState.status === 'error')
    state = {
      status: 'error',
      session: null,
      message: sessionState.message ?? connectionMessage,
    }
  else if (sessionState.status === 'recovery')
    state = { status: 'recovery', session: sessionState.session }
  else if (!session || !session.user.email_confirmed_at)
    state = session
      ? { status: 'blocked', session }
      : { status: 'initializing', session: null }
  else if (
    profileResult?.token !== session.access_token ||
    profileResult.revision !== profileRevision
  )
    state = { status: 'loading', session }
  else if ('message' in profileResult.result)
    state = { status: 'error', session, message: profileResult.result.message }
  else if (
    !profileResult.result.profile ||
    profileResult.result.profile.status === 'disabled'
  )
    state = { status: 'blocked', session }
  else
    state = { status: 'ready', session, profile: profileResult.result.profile }

  function refresh() {
    if (session) retryProfile((revision) => revision + 1)
    else {
      setSessionState({ status: 'initializing', session: null })
      retrySession((revision) => revision + 1)
    }
  }

  async function signOut() {
    signingOut.current = true
    try {
      const { error } = await getSupabaseClient().auth.signOut({
        scope: 'local',
      })
      if (error) throw error
      recordSession(false)
      setSessionState({ status: 'anonymous', session: null, expired: false })
    } finally {
      signingOut.current = false
    }
  }

  return (
    <AuthContext.Provider value={{ state, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}
