import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { authApi } from '@/api'
import { membersApi } from '@/api'
import type { Member, RegisterData } from '@/types'
import { apiClient } from '@/api'
import { askWhichAccount, stopAskingWhichAccount } from '@/lib/oidc'

export const useAuthStore = defineStore('auth', () => {
  const member = ref<Member | null>(null)
  // Who signed in but could not come in, so the next page can greet them.
  // Kept for this tab, so that reloading an application does not forget them.
  const turnedAway = ref<{ email: string; name: string } | null>(JSON.parse(sessionStorage.getItem('turned_away') ?? 'null'))
  watch(turnedAway, who => {
    if (who) sessionStorage.setItem('turned_away', JSON.stringify(who))
    else sessionStorage.removeItem('turned_away')
  }, { flush: 'sync' })
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => !!member.value && !!apiClient.getToken())
  const isAdmin = computed(() => member.value?.roles?.some(r => r.name === 'admin') ?? false)
  const isCommunityLead = computed(() => member.value?.roles?.some(r => r.name === 'community_lead') ?? false)
  const isScout = computed(() => {
    // Check both roles array and scout object
    const hasScoutRole = member.value?.roles?.some(r => r.name === 'scout') ?? false
    const hasScoutObject = member.value?.scout != null
    return hasScoutRole || hasScoutObject
  })
  const isApproved = computed(() => member.value?.status === 'approved')
  const isPending = computed(() => member.value?.status === 'pending')

  // When somebody signed in but cannot come in, `reason` says why, so the
  // callback page knows where to take them.
  async function signIn(idToken: string) {
    loading.value = true
    error.value = null
    turnedAway.value = null
    try {
      const response = await authApi.signIn(idToken)
      if (!response.data) throw new Error(response.message)
      member.value = response.data.member
      stopAskingWhichAccount()
      return { success: true as const }
    } catch (e: any) {
      const body = e.response?.data
      error.value = body?.message || 'Sign in failed. Please try again.'
      if (body?.data?.reason) {
        turnedAway.value = { email: body.data.email, name: body.data.name }
        askWhichAccount()
      }
      return { success: false as const, reason: body?.data?.reason as string | undefined }
    } finally {
      loading.value = false
    }
  }

  async function register(data: RegisterData) {
    loading.value = true
    error.value = null
    try {
      const response = await authApi.register(data)
      if (response.status) {
        return { success: true, data: response.data }
      } else {
        error.value = response.message || 'Registration failed'
        return { success: false, error: error.value }
      }
    } catch (e: any) {
      error.value = e.response?.data?.message || e.message || 'Registration failed'
      return { success: false, error: error.value }
    } finally {
      loading.value = false
    }
  }

  async function verifyEmail(token: string) {
    loading.value = true
    error.value = null
    try {
      const response = await authApi.verifyEmail(token)
      return { success: response.status, message: response.message }
    } catch (e: any) {
      error.value = e.response?.data?.message || e.message || 'Verification failed'
      return { success: false, error: error.value }
    } finally {
      loading.value = false
    }
  }

  async function fetchCurrentMember() {
    if (!apiClient.getToken()) return

    loading.value = true
    try {
      const response = await membersApi.getMe()
      if (response.status && response.data) {
        member.value = response.data
      }
    } catch (e) {
      // Token might be invalid
      endSession()
    } finally {
      loading.value = false
    }
  }

  function endSession() {
    authApi.logout()
    member.value = null
  }

  function logout() {
    endSession()
    turnedAway.value = null
    askWhichAccount()
  }

  function clearError() {
    error.value = null
  }

  return {
    member,
    turnedAway,
    loading,
    error,
    isAuthenticated,
    isAdmin,
    isCommunityLead,
    isScout,
    isApproved,
    isPending,
    signIn,
    register,
    verifyEmail,
    fetchCurrentMember,
    logout,
    clearError
  }
})
