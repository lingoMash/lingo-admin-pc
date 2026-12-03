<script setup lang="ts">
import UserPasswordForm from '@/components/custom/UserPasswordForm.vue'
import { useAuthStore } from '@/store'

const authStore = useAuthStore()
const router = useRouter()
const appName = import.meta.env.VITE_APP_NAME

function handleSuccess() {
  router.push({ name: 'login', replace: true })
}

function logout() {
  authStore.logout()
}
</script>

<template>
  <n-el class="force-password-page" style="background-color: var(--body-color);">
    <n-card class="force-password-card" :bordered="false">
      <div class="force-password-brand">
        <span class="force-password-brand__name">{{ appName }}</span>
        <h1 class="force-password-brand__title">
          {{ $t('forcePassword.title') }}
        </h1>
        <p class="force-password-brand__desc">
          {{ $t('forcePassword.desc') }}
        </p>
      </div>

      <UserPasswordForm label-placement="top" @success="handleSuccess" />

      <div class="mt-2 text-center">
        <n-button text @click="logout">
          {{ $t('forcePassword.logout') }}
        </n-button>
      </div>
    </n-card>
  </n-el>
</template>

<style scoped>
.force-password-page {
  display: grid;
  min-height: 100vh;
  padding: 24px;
  place-items: center;
}

.force-password-card {
  width: min(440px, 100%);
}

.force-password-brand {
  margin-bottom: 20px;
  text-align: center;
}

.force-password-brand__name {
  color: var(--primary-color);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.force-password-brand__title {
  margin: 8px 0 6px;
  font-size: 24px;
  font-weight: 600;
}

.force-password-brand__desc {
  color: var(--text-color-3);
  font-size: 13px;
  line-height: 1.6;
}
</style>
