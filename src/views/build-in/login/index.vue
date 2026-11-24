<script setup lang="ts">
import { Login, Register, ResetPwd } from './components'

type IformType = 'login' | 'register' | 'resetPwd'
const formType: Ref<IformType> = ref('login')
const formComponets = {
  login: Login,
  register: Register,
  resetPwd: ResetPwd,
}

const appName = import.meta.env.VITE_APP_NAME
const copyright = import.meta.env.VITE_COPYRIGHT_INFO
</script>

<template>
  <n-el class="wh-full flex overflow-hidden" style="background-color: var(--body-color);">
    <!-- 品牌区 -->
    <aside class="login-brand">
      <div class="login-brand__grid" aria-hidden="true" />
      <div class="login-brand__glow" aria-hidden="true" />

      <div class="relative z-1 flex-y-center gap-3">
        <span class="h-10 w-10 flex-center rounded-xl bg-white">
          <img src="/logo-mark.png" alt="" class="h-6 w-auto">
        </span>
        <span class="text-lg text-white font-600 tracking-wide">{{ appName }}</span>
      </div>

      <div class="relative z-1 w-full max-w-320px">
        <div class="rounded-3xl bg-white p-5 shadow-2xl">
          <img src="/logo.png" :alt="appName" class="block w-full">
        </div>
        <p class="mt-8 text-xl text-white font-600 tracking-wide">
          {{ $t('login.brandEnName') }}
        </p>
        <p class="mt-3 text-sm text-white/65 leading-relaxed">
          {{ $t('login.brandSlogan') }}
        </p>
      </div>

      <p class="relative z-1 text-xs text-white/45">
        {{ copyright }}
      </p>
    </aside>

    <!-- 表单区 -->
    <main class="relative min-w-0 flex-1 flex-col-center overflow-y-auto p-6">
      <div class="absolute top-6 right-6 flex-y-center gap-1">
        <DarkModeSwitch />
        <LangsSwitch />
      </div>

      <div class="w-full max-w-400px">
        <div class="mb-6 flex flex-col items-center lg:mb-8">
          <img src="/logo.png" :alt="appName" class="h-20 w-auto rounded-xl bg-white p-2 shadow-sm">
          <span class="mt-3 text-lg font-600 lg:hidden">{{ appName }}</span>
          <span class="text-xs opacity-60 tracking-widest lg:hidden">{{ $t('login.brandEnName') }}</span>
        </div>

        <n-el
          class="rounded-2xl p-6 sm:p-8"
          style="background-color: var(--card-color); box-shadow: var(--box-shadow-1);"
        >
          <transition
            name="fade-slide"
            mode="out-in"
          >
            <component
              :is="formComponets[formType]"
              v-model="formType"
            />
          </transition>
        </n-el>

        <p class="mt-5 text-center text-xs" style="color: var(--text-color-3);">
          {{ copyright }}
        </p>
      </div>
    </main>
  </n-el>
</template>

<style scoped>
.login-brand {
  position: relative;
  display: none;
  flex-direction: column;
  justify-content: space-between;
  gap: 32px;
  width: 52%;
  max-width: 760px;
  padding: 48px;
  overflow: hidden;
  color: #fff;
  background:
    radial-gradient(120% 90% at 85% 0%, rgba(48, 144, 224, 0.38) 0%, transparent 55%),
    linear-gradient(160deg, #071527 0%, #0b2444 48%, #0f3f74 100%);
}

@media (min-width: 1024px) {
  .login-brand {
    display: flex;
  }
}

.login-brand__grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.06) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.06) 1px, transparent 1px);
  background-size: 46px 46px;
  mask-image: radial-gradient(circle at 30% 25%, #000 0%, transparent 72%);
}

.login-brand__glow {
  position: absolute;
  right: -120px;
  bottom: -160px;
  width: 420px;
  height: 420px;
  pointer-events: none;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(64, 176, 255, 0.28) 0%, transparent 70%);
}
</style>
