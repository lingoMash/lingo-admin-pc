<script setup lang="ts">
import { fetchCaptcha, verifyCaptcha } from '@/service'

const props = defineProps<{
  show: boolean
}>()

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'success', ticket: string): void
}>()

const { t } = useI18n()

const challenge = ref<Api.Login.CaptchaChallenge | null>(null)
const loading = ref(false)
const verifying = ref(false)
const dragging = ref(false)
const errorMessage = ref('')
const offset = ref(0)
const stageRef = ref<HTMLElement | null>(null)
const handleRef = ref<HTMLElement | null>(null)
const stageWidth = ref(0)

let requestId = 0
let startClientX = 0
let startOffset = 0
let activePointerId: number | null = null
let resizeObserver: ResizeObserver | null = null

const scale = computed(() => {
  if (!challenge.value || stageWidth.value <= 0)
    return 1
  return stageWidth.value / challenge.value.width
})

const maxOffset = computed(() => {
  if (!challenge.value)
    return 0
  return challenge.value.width - challenge.value.pieceSize
})

const ariaValueNow = computed(() => Math.round(offset.value))

const pieceStyle = computed(() => {
  if (!challenge.value)
    return {}

  return {
    left: `${offset.value * scale.value}px`,
    top: `${challenge.value.pieceY * scale.value}px`,
    width: `${challenge.value.pieceSize * scale.value}px`,
    height: `${challenge.value.pieceSize * scale.value}px`,
  }
})

const handleStyle = computed(() => ({
  left: `${offset.value * scale.value}px`,
  width: `${challenge.value ? challenge.value.pieceSize * scale.value : 0}px`,
}))

const progressStyle = computed(() => ({
  width: `${offset.value * scale.value}px`,
}))

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function measureStage() {
  stageWidth.value = stageRef.value?.clientWidth ?? 0
}

function observeStage() {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (!stageRef.value)
    return

  measureStage()
  resizeObserver = new ResizeObserver(() => measureStage())
  resizeObserver.observe(stageRef.value)
}

async function loadChallenge(errorToShow = '') {
  const id = ++requestId
  loading.value = true
  errorMessage.value = errorToShow
  offset.value = 0

  try {
    const { isSuccess, data, message } = await fetchCaptcha()
    if (id !== requestId)
      return

    if (!isSuccess || !data) {
      challenge.value = null
      errorMessage.value = message || t('login.captchaFailed')
      return
    }

    challenge.value = data
    await nextTick()
    measureStage()
    // 让键盘用户直接操作滑块，同时避免弹窗焦点停在关闭按钮上
    handleRef.value?.focus()
  }
  catch (error) {
    if (id !== requestId)
      return

    console.warn('[Captcha Error]:', error)
    challenge.value = null
    errorMessage.value = t('login.captchaFailed')
  }
  finally {
    if (id === requestId)
      loading.value = false
  }
}

watch(challenge, async (value) => {
  if (!value) {
    resizeObserver?.disconnect()
    resizeObserver = null
    stageWidth.value = 0
    return
  }

  await nextTick()
  observeStage()
})

watch(() => props.show, (show) => {
  if (show) {
    loadChallenge()
    return
  }

  requestId++
  challenge.value = null
  errorMessage.value = ''
  offset.value = 0
  loading.value = false
  verifying.value = false
  dragging.value = false
  activePointerId = null
}, { immediate: true })

onBeforeUnmount(() => {
  requestId++
  resizeObserver?.disconnect()
})

function onVisibleChange(value: boolean) {
  emit('update:show', value)
}

function refresh() {
  if (loading.value || verifying.value)
    return
  loadChallenge()
}

function onPointerDown(event: PointerEvent) {
  if (!challenge.value || verifying.value)
    return

  const target = event.currentTarget as HTMLElement
  dragging.value = true
  activePointerId = event.pointerId
  startClientX = event.clientX
  startOffset = offset.value
  target.setPointerCapture(event.pointerId)
  event.preventDefault()
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value || event.pointerId !== activePointerId)
    return

  const delta = (event.clientX - startClientX) / scale.value
  offset.value = clamp(startOffset + delta, 0, maxOffset.value)
  event.preventDefault()
}

function onPointerUp(event: PointerEvent) {
  if (!dragging.value || event.pointerId !== activePointerId)
    return

  dragging.value = false
  activePointerId = null
  const target = event.currentTarget as HTMLElement
  if (target.hasPointerCapture(event.pointerId))
    target.releasePointerCapture(event.pointerId)

  if (offset.value > 0)
    submit()
}

function moveBy(delta: number) {
  if (verifying.value)
    return
  offset.value = clamp(offset.value + delta, 0, maxOffset.value)
}

async function submit() {
  if (!challenge.value || verifying.value)
    return

  if (offset.value <= 0) {
    errorMessage.value = t('login.captchaTip')
    return
  }

  const challengeId = challenge.value.challengeId
  let failureMessage = ''

  verifying.value = true
  errorMessage.value = ''
  try {
    const { isSuccess, data, message } = await verifyCaptcha({
      challengeId,
      x: Math.round(offset.value),
    })

    if (!props.show || challenge.value?.challengeId !== challengeId)
      return

    if (isSuccess && data?.captchaTicket) {
      emit('success', data.captchaTicket)
      return
    }

    failureMessage = message || t('login.captchaFailed')
  }
  catch (error) {
    if (!props.show)
      return

    console.warn('[Captcha Verify Error]:', error)
    failureMessage = t('login.captchaFailed')
  }
  finally {
    verifying.value = false
  }

  if (props.show)
    await loadChallenge(failureMessage)
}
</script>

<template>
  <n-modal
    :show="show"
    preset="card"
    :title="t('login.captchaTitle')"
    style="width: 380px; max-width: calc(100vw - 32px);"
    :mask-closable="false"
    closable
    @update:show="onVisibleChange"
    @close="onVisibleChange(false)"
  >
    <div class="captcha-body">
      <n-spin :show="loading || verifying">
        <div v-if="challenge" ref="stageRef" class="captcha-stage">
          <img :src="challenge.background" class="captcha-bg" alt="" draggable="false">
          <img :src="challenge.puzzle" class="captcha-piece" :style="pieceStyle" alt="" draggable="false">
        </div>
        <div v-else class="captcha-placeholder">
          {{ loading ? t('login.captchaLoading') : t('login.captchaFailed') }}
        </div>
      </n-spin>

      <div v-if="challenge" class="captcha-track">
        <div class="captcha-track-fill" :style="progressStyle" />
        <div
          ref="handleRef"
          class="captcha-handle"
          :class="{ 'captcha-handle--dragging': dragging }"
          :style="handleStyle"
          role="slider"
          tabindex="0"
          :aria-label="t('login.captchaSliderLabel')"
          :aria-valuemin="0"
          :aria-valuemax="maxOffset"
          :aria-valuenow="ariaValueNow"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @keydown.left.prevent="moveBy(-2)"
          @keydown.right.prevent="moveBy(2)"
          @keydown.enter.prevent="submit"
          @keydown.space.prevent="submit"
        >
          <span class="captcha-arrow" aria-hidden="true">→</span>
        </div>
      </div>

      <div class="captcha-footer">
        <span class="captcha-tip" :class="{ 'captcha-tip--error': !!errorMessage }" aria-live="polite">
          {{ errorMessage || t('login.captchaTip') }}
        </span>
        <n-button text type="primary" size="small" :disabled="loading || verifying" @click="refresh">
          {{ t('login.captchaRefresh') }}
        </n-button>
      </div>
    </div>
  </n-modal>
</template>

<style scoped>
.captcha-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.captcha-stage {
  position: relative;
  width: 100%;
  max-width: 320px;
  margin: 0 auto;
  overflow: hidden;
  background: rgba(128, 128, 128, 0.1);
  border-radius: 8px;
  user-select: none;
}

.captcha-bg {
  display: block;
  width: 100%;
  height: auto;
  pointer-events: none;
}

.captcha-piece {
  position: absolute;
  pointer-events: none;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.25));
}

.captcha-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 320px;
  height: 160px;
  margin: 0 auto;
  color: rgba(128, 128, 128, 1);
  font-size: 12px;
  background: rgba(128, 128, 128, 0.1);
  border-radius: 8px;
}

.captcha-track {
  position: relative;
  width: 100%;
  max-width: 320px;
  height: 50px;
  margin: 0 auto;
  overflow: hidden;
  background: rgba(128, 128, 128, 0.12);
  border-radius: 8px;
}

.captcha-track-fill {
  position: absolute;
  inset: 0 auto 0 0;
  height: 100%;
  background: rgba(24, 160, 88, 0.18);
}

.captcha-handle {
  position: absolute;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #fff;
  cursor: grab;
  background: #18a058;
  border-radius: 8px;
  outline: none;
  touch-action: none;
  transition: background-color 0.2s;
}

.captcha-handle:focus-visible {
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px #18a058;
}

.captcha-handle--dragging {
  cursor: grabbing;
  background: #36ad6a;
}

.captcha-arrow {
  font-size: 18px;
  line-height: 1;
}

.captcha-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}

.captcha-tip {
  color: rgba(128, 128, 128, 1);
  font-size: 12px;
}

.captcha-tip--error {
  color: #d03050;
}
</style>
