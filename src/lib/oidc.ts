import { UserManager, WebStorageStateStore, type User } from 'oidc-client-ts'

// The login system Senpai's apps share. Which one is set where the site is
// built, because each has its own number for this website.
let manager: UserManager | undefined
function userManager(): UserManager {
  const authority = import.meta.env.VITE_ZITADEL_AUTHORITY
  const clientId = import.meta.env.VITE_ZITADEL_CLIENT_ID
  if (!authority || !clientId) throw new Error('Signing in is not set up here.')
  return (manager ??= new UserManager({
    authority,
    client_id: clientId,
    redirect_uri: `${window.location.origin}/auth/callback`,
    response_type: 'code',
    scope: 'openid profile email',
    // Only needed until the callback page has used it, so it goes with the tab.
    userStore: new WebStorageStateStore({ store: window.sessionStorage }),
  }))
}

// Sends the browser to the sign-in page, remembering where the person was going.
export function startSignIn(to: string): Promise<void> {
  return userManager().signinRedirect({ state: { to }, prompt: prompt() })
}

export interface SignedIn {
  idToken: string
  to: string
}

// Phones have no second window, only another tab to get lost in.
export function hasRoomForAWindow(): boolean {
  return window.matchMedia('(min-width: 768px) and (pointer: fine)').matches
}

// Does the same in a window of its own, with this page left open behind it.
// Has to be called straight from a click, or the browser blocks the window.
// Returns 'blocked' when it did, and 'closed' when the person gave up.
export async function signInWindow(to: string, signal: AbortSignal): Promise<SignedIn | 'blocked' | 'closed'> {
  try {
    const user = await userManager().signinPopup({
      state: { to },
      prompt: prompt(),
      popupWindowTarget: 'senpai-id',
      popupWindowFeatures: { width: 520, height: 820 },
      popupAbortOnClose: true,
      popupSignal: signal,
    })
    return await proof(user)
  } catch (e) {
    const why = e instanceof Error ? e.message : ''
    if (why.includes('disposed window')) return 'blocked'
    if (why === 'Popup closed by user' || signal.aborted) return 'closed'
    throw e
  }
}

// Somebody stays signed in to the login system after leaving this site, so
// signing in again would bring back the same account without asking. After
// signing out, or being turned away, they are asked which one to use.
const chooseAccount = 'choose_account'
function prompt() {
  return sessionStorage.getItem(chooseAccount) ? 'select_account' : undefined
}
export function askWhichAccount() {
  sessionStorage.setItem(chooseAccount, 'yes')
}
export function stopAskingWhichAccount() {
  sessionStorage.removeItem(chooseAccount)
}

// Finishes the trip back. In a window of its own there is nothing to return:
// the page that opened it carries on, and closes it.
export async function finishSignIn(): Promise<SignedIn | undefined> {
  const user = await userManager().signinCallback()
  return user && proof(user)
}

// The proof goes to our API, which decides whether this person is a member,
// and is not kept.
async function proof(user: User): Promise<SignedIn> {
  await userManager().removeUser()
  if (!user.id_token) throw new Error('Sign in failed. Please try again.')
  const to = (user.state as { to?: string } | undefined)?.to
  return { idToken: user.id_token, to: insideThisSite(to) }
}

// Only ever a page of ours, so a crafted link cannot send somebody elsewhere.
export function insideThisSite(to: unknown): string {
  return typeof to === 'string' && /^\/(?![/\\])/.test(to) ? to : '/dashboard'
}
