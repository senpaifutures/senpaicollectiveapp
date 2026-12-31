import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

// Takes somebody who has proved who they are to the right page. Returns what
// to tell them when there is none.
export function useEnter() {
  const router = useRouter()
  const authStore = useAuthStore()

  return async function enter({ idToken, to }: { idToken: string; to: string }): Promise<string | undefined> {
    const { success, reason } = await authStore.signIn(idToken)
    if (success) return void (await router.replace(to))
    const next = { no_membership: 'join', pending_approval: 'pending' }[reason ?? '']
    if (!next) return authStore.error || 'Sign in failed. Please try again.'
    authStore.clearError() // the next page explains it
    await router.replace({ name: next })
  }
}
