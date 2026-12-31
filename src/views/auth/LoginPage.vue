<script setup lang="ts">
import AuthLayout from '@/components/layout/AuthLayout.vue'
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { hasRoomForAWindow, insideThisSite, signInWindow, startSignIn } from '@/lib/oidc'
import { useEnter } from '@/composables/useEnter'
import BaseButton from '@/components/common/BaseButton.vue'
import BaseAlert from '@/components/common/BaseAlert.vue'

const route = useRoute()
const enter = useEnter()
const leaving = ref(false)
const error = ref('')
const windowOpen = ref(false)
let giveUp = new AbortController()
onUnmounted(() => giveUp.abort())

const notAnswering = 'The sign-in page is not answering. Please try again in a moment.'

async function signIn() {
  if (!hasRoomForAWindow()) return signInHere()
  leaving.value = windowOpen.value = true
  error.value = ''
  giveUp = new AbortController()
  const { signal } = giveUp
  try {
    const result = await signInWindow(insideThisSite(route.query.redirect), signal)
    if (signal.aborted) return
    windowOpen.value = false
    if (result === 'blocked') return signInHere()
    if (result !== 'closed') error.value = (await enter(result)) ?? ''
  } catch {
    error.value = notAnswering
  }
  leaving.value = windowOpen.value = false
}

async function signInHere() {
  giveUp.abort()
  leaving.value = true
  windowOpen.value = false
  error.value = ''
  try {
    await startSignIn(insideThisSite(route.query.redirect))
  } catch {
    leaving.value = false
    error.value = notAnswering
  }
}

// Coming back from it by the Back button brings this page back as it was left.
function onReturn(event: PageTransitionEvent) {
  if (event.persisted) leaving.value = false
}

onMounted(() => {
  window.addEventListener('pageshow', onReturn, { once: true })
  // Somebody who has just set up their account has already asked to come in.
  if (route.query.continue) signInHere()
})
</script>

<template>
  <AuthLayout title="Sign in to your account" eyebrow="Welcome back">
    <template #intro><p>Not a member yet? <RouterLink to="/join">Apply to join</RouterLink></p></template>
    <BaseAlert v-if="error" type="error" class="mb-6" dismissible @dismiss="error = ''">{{ error }}</BaseAlert>
    <form class="space-y-6" @submit.prevent="signIn">
      <p class="text-gray-700">
        Your Senpai ID is one account for the Collective, the Academy and everything else we make.
      </p>
      <BaseButton type="submit" class="w-full" size="lg" :loading="leaving">Sign in with Senpai ID</BaseButton>
      <p v-if="windowOpen" class="text-sm text-gray-600" role="status">
        Use the window that opened to sign in. Can't see it?
        <button type="button" class="font-semibold underline" @click="signInHere">Continue in this tab</button>
      </p>
    </form>
  </AuthLayout>
</template>
