<script setup lang="ts">
import { useAppStore } from '@/store'
import IconPermissions from '~icons/icon-park-outline/permissions'
import IconRobot from '~icons/icon-park-outline/robot'
import IconTreeList from '~icons/icon-park-outline/tree-list'
import IconUser from '~icons/icon-park-outline/user'
import { Login, Register, ResetPwd } from './components'

type IformType = 'login' | 'register' | 'resetPwd'
const formType: Ref<IformType> = ref('login')
const formComponets = {
  login: Login,
  register: Register,
  resetPwd: ResetPwd,
}

const { t } = useI18n()
const appStore = useAppStore()
const appName = import.meta.env.VITE_APP_NAME
const copyright = import.meta.env.VITE_COPYRIGHT_INFO

const capabilities = computed(() => [
  {
    icon: IconUser,
    title: t('login.featureAuthTitle'),
    desc: t('login.featureAuthDesc'),
  },
  {
    icon: IconPermissions,
    title: t('login.featurePermTitle'),
    desc: t('login.featurePermDesc'),
  },
  {
    icon: IconTreeList,
    title: t('login.featureOrgTitle'),
    desc: t('login.featureOrgDesc'),
  },
  {
    icon: IconRobot,
    title: t('login.featureAgentTitle'),
    desc: t('login.featureAgentDesc'),
  },
])
</script>

<template>
  <n-el class="login-page" style="background-color: var(--body-color);">
    <div class="login-switches">
      <DarkModeSwitch />
      <LangsSwitch />
    </div>

    <!-- 左侧产品能力展示 -->
    <section class="login-showcase" aria-labelledby="login-showcase-title">
      <div class="login-showcase__inner">
        <p class="login-showcase__eyebrow">
          <span class="login-showcase__dot" aria-hidden="true" />
          {{ $t('login.brandName') }}
        </p>
        <h1 id="login-showcase-title" class="login-showcase__title">
          {{ $t('login.brandSlogan') }}
        </h1>
        <p class="login-showcase__desc">
          {{ $t('login.showcaseDesc') }}
        </p>

        <div class="login-capabilities">
          <h2 class="login-capabilities__title">
            {{ $t('login.capabilitiesTitle') }}
          </h2>
          <n-carousel
            class="login-carousel"
            effect="slide"
            autoplay
            :interval="5000"
            dot-type="line"
            dot-placement="bottom"
            loop
          >
            <n-carousel-item v-for="(item, index) in capabilities" :key="item.title">
              <div class="login-capability">
                <span class="login-capability__index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
                <span class="login-capability__icon" aria-hidden="true">
                  <n-icon :size="22">
                    <component :is="item.icon" />
                  </n-icon>
                </span>
                <h3 class="login-capability__title">
                  {{ item.title }}
                </h3>
                <p class="login-capability__desc">
                  {{ item.desc }}
                </p>
              </div>
            </n-carousel-item>
          </n-carousel>
        </div>

        <p class="login-showcase__copyright">
          {{ copyright }}
        </p>
      </div>
    </section>

    <!-- 右侧登录区 -->
    <aside class="login-panel">
      <div class="login-card">
        <div class="login-brand">
          <img
            v-if="appStore.colorMode === 'dark'"
            src="/logo-mark.png"
            :alt="appName"
            class="login-brand__logo"
          >
          <img
            v-else
            src="/logo-symbol.png"
            :alt="appName"
            class="login-brand__logo"
          >
          <div class="login-brand__meta">
            <n-h3 class="login-brand__name">
              {{ $t('login.brandName') }}
            </n-h3>
            <p class="login-brand__sub">
              {{ $t('login.brandEnName') }}
            </p>
          </div>
        </div>

        <div class="login-slot">
          <transition name="fade-slide" mode="out-in">
            <component
              :is="formComponets[formType]"
              v-model="formType"
            />
          </transition>
        </div>

        <p class="login-copyright lg:hidden">
          {{ copyright }}
        </p>
      </div>
    </aside>
  </n-el>
</template>

<style scoped>
.login-page {
  display: flex;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.login-switches {
  position: fixed;
  top: 40px;
  right: 40px;
  z-index: 10;
  display: flex;
  gap: 2px;
  align-items: center;
  font-size: 18px;
}

/* 左侧产品能力展示 */
.login-showcase {
  display: none;
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  background-image:
    radial-gradient(46% 38% at 6% 2%, color-mix(in srgb, var(--primary-color) 8%, transparent) 0%, transparent 70%),
    radial-gradient(40% 36% at 100% 100%, color-mix(in srgb, var(--primary-color) 6%, transparent) 0%, transparent 70%);
}

@media (min-width: 1024px) {
  .login-showcase {
    display: flex;
  }
}

.login-showcase__inner {
  width: 100%;
  max-width: 680px;
  margin: auto;
  padding: 56px clamp(40px, 5vw, 80px);
}

.login-showcase__eyebrow {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0 0 18px;
  font-size: 12px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-color-3);
}

.login-showcase__dot {
  width: 6px;
  height: 6px;
  background-color: var(--primary-color);
  border-radius: 50%;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--primary-color) 14%, transparent);
}

.login-showcase__title {
  margin: 0;
  font-size: clamp(30px, 2.8vw, 38px);
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.02em;
  color: var(--text-color-1);
}

.login-showcase__desc {
  max-width: 34em;
  margin: 18px 0 0;
  font-size: 14px;
  line-height: 1.9;
  color: var(--text-color-3);
}

.login-capabilities {
  margin-top: 40px;
}

.login-capabilities__title {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--text-color-1);
}

.login-capabilities__title::before {
  content: '';
  width: 3px;
  height: 14px;
  background-color: var(--primary-color);
  border-radius: 2px;
}

.login-carousel {
  height: 240px;
  --n-dot-color: color-mix(in srgb, var(--text-color-3) 30%, transparent);
  --n-dot-color-focus: color-mix(in srgb, var(--text-color-3) 30%, transparent);
  --n-dot-color-active: var(--primary-color);
}

.login-capability {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100%;
  padding: 28px 32px 40px;
  overflow: hidden;
  background-color: var(--card-color);
  background-image: radial-gradient(72% 92% at 100% 0%, color-mix(in srgb, var(--primary-color) 7%, transparent) 0%, transparent 70%);
  border: 1px solid var(--divider-color);
  border-radius: 12px;
}

.login-capability__index {
  position: absolute;
  top: 18px;
  right: 26px;
  font-size: 54px;
  font-weight: 700;
  line-height: 1;
  color: color-mix(in srgb, var(--primary-color) 14%, transparent);
  letter-spacing: -0.02em;
  user-select: none;
}

.login-capability__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: var(--primary-color);
  background-color: color-mix(in srgb, var(--primary-color) 10%, transparent);
  border-radius: 10px;
}

.login-capability__title {
  margin: 18px 0 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-color-1);
}

.login-capability__desc {
  max-width: 30em;
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-color-3);
}

.login-showcase__copyright {
  margin: 56px 0 0;
  font-size: 12px;
  color: var(--text-color-3);
}

/* 右侧登录区 */
.login-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow-y: auto;
  background-color: var(--card-color);
}

@media (min-width: 1024px) {
  .login-panel {
    flex-shrink: 0;
    width: 480px;
    border-left: 1px solid var(--divider-color);
  }
}

.login-card {
  width: 100%;
  max-width: 432px;
  padding: 48px 24px;
  margin: auto;
}

.login-brand {
  display: flex;
  gap: 14px;
  align-items: center;
}

.login-brand__logo {
  flex-shrink: 0;
  width: auto;
  height: 56px;
  object-fit: contain;
}

.login-brand__meta {
  min-width: 0;
}

.login-brand__name {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.04em;
  color: var(--text-color-1);
}

.login-brand__sub {
  margin: 4px 0 0;
  font-size: 10px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-color-3);
}

.login-slot {
  width: 100%;
  margin-top: 36px;
}

.login-copyright {
  margin: 32px 0 0;
  font-size: 12px;
  color: var(--text-color-3);
}
</style>
