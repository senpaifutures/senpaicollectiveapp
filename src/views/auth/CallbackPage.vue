<script setup lang="ts">
import AuthLayout from '@/components/layout/AuthLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { ref, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { finishSignIn } from '@/lib/oidc'
import { useEnter } from '@/composables/useEnter'

const enter = useEnter()

const message = ref('Taking you in…')
const failed = ref(false)

onMounted(async () => {
  let problem: string | undefined
  try {
    const signedIn = await finishSignIn()
    if (signedIn) problem = await enter(signedIn)
    else message.value = 'You can close this window.' // it normally closes itself
  } catch {
    problem = 'Sign in failed. Please try again.'
  }
  if (problem) {
    failed.value = true
    message.value = problem
  }
})
</script>

<template>
  <AuthLayout :title="failed ? 'Sign in failed' : 'Signing you in…'" eyebrow="Your account">
    <div class="text-center" role="status">
      <LoadingSpinner v-if="!failed" size="lg" class="mx-auto mb-6" />
      <p class="text-gray-700">{{ message }}</p>
      <RouterLink v-if="failed" to="/login" class="auth-primary mt-6">Back to sign in</RouterLink>
    </div>
  </AuthLayout>
</template>
