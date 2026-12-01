<script setup lang="ts">
import ChatPanel from './ChatPanel.vue'
import botAvatar from '@/assets/images/chat-assistant.png'
import { useChatUiStore } from '@/store'
import { $t } from '@/utils/i18n'

/** 浮动图标直径与视口边距（px） */
const LAUNCHER_SIZE = 56
const VIEWPORT_MARGIN = 12
/** 拖拽判定阈值（px）：位移小于该值视为点击 */
const DRAG_THRESHOLD = 4
/** 面板默认尺寸与可缩放边界（px）：左侧会话栏需要更宽的最小宽度 */
const PANEL_DEFAULT_WIDTH = 640
const PANEL_DEFAULT_HEIGHT = 560
const PANEL_MIN_WIDTH = 480
const PANEL_MIN_HEIGHT = 360

const { width: viewportWidth, height: viewportHeight } = useWindowSize()

/** 图标左上角坐标：初始停在右下角 */
const launcherPosition = reactive({
  x: Math.max(window.innerWidth - LAUNCHER_SIZE - 24, VIEWPORT_MARGIN),
  y: Math.max(window.innerHeight - LAUNCHER_SIZE - 24, VIEWPORT_MARGIN),
})

const panelOpen = ref(false)
const panelRef = ref<InstanceType<typeof ChatPanel>>()
const chatUi = useChatUiStore()

const dragState = reactive({
  active: false,
  moved: false,
  startX: 0,
  startY: 0,
  originX: 0,
  originY: 0,
})
/** 拖拽结束后抑制随后的 click，避免拖拽误触发开关 */
let suppressClick = false

const launcherStyle = computed(() => ({
  left: `${launcherPosition.x}px`,
  top: `${launcherPosition.y}px`,
}))

/** 面板可用尺寸边界：始终收敛在当前视口内 */
const panelLimits = computed(() => {
  const maxWidth = Math.max(viewportWidth.value - VIEWPORT_MARGIN * 2, 1)
  const maxHeight = Math.max(viewportHeight.value - VIEWPORT_MARGIN * 2, 1)
  return {
    maxWidth,
    maxHeight,
    minWidth: Math.min(PANEL_MIN_WIDTH, maxWidth),
    minHeight: Math.min(PANEL_MIN_HEIGHT, maxHeight),
  }
})

/** 面板当前尺寸：缩放后保留，重开面板不重置 */
const panelSize = reactive({
  width: PANEL_DEFAULT_WIDTH,
  height: PANEL_DEFAULT_HEIGHT,
})

const panelSizeClamped = computed(() => ({
  width: clampInRange(panelSize.width, panelLimits.value.minWidth, panelLimits.value.maxWidth),
  height: clampInRange(panelSize.height, panelLimits.value.minHeight, panelLimits.value.maxHeight),
}))

/** 水平 / 垂直展开方向：决定面板贴图标的一侧 */
const expandRight = computed(() => launcherPosition.x + LAUNCHER_SIZE / 2 < viewportWidth.value / 2)
const expandUp = computed(() => launcherPosition.y + LAUNCHER_SIZE / 2 > viewportHeight.value / 2)

/** 缩放把手放在远离图标的一角，拖动时面板向远离图标的方向生长 */
const resizeCorner = computed<'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'>(() => {
  const horizontal = expandRight.value ? 'right' : 'left'
  const vertical = expandUp.value ? 'top' : 'bottom'
  return `${vertical}-${horizontal}` as 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
})

/** 面板紧贴图标：水平按图标所在半屏决定展开侧，垂直同理，并收敛在视口内 */
const panelStyle = computed(() => {
  const { width, height } = panelSizeClamped.value
  const rawLeft = expandRight.value
    ? launcherPosition.x + LAUNCHER_SIZE + VIEWPORT_MARGIN
    : launcherPosition.x - width - VIEWPORT_MARGIN
  const rawTop = expandUp.value
    ? launcherPosition.y + LAUNCHER_SIZE - height
    : launcherPosition.y
  return {
    left: `${clampInRange(rawLeft, VIEWPORT_MARGIN, viewportWidth.value - width - VIEWPORT_MARGIN)}px`,
    top: `${clampInRange(rawTop, VIEWPORT_MARGIN, viewportHeight.value - height - VIEWPORT_MARGIN)}px`,
    width: `${width}px`,
    height: `${height}px`,
  }
})

function clampInRange(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

/** 面板把手拖动：收敛到最小尺寸与视口边界 */
function onPanelResize(size: { width: number, height: number }) {
  panelSize.width = clampInRange(size.width, panelLimits.value.minWidth, panelLimits.value.maxWidth)
  panelSize.height = clampInRange(size.height, panelLimits.value.minHeight, panelLimits.value.maxHeight)
}

function onLauncherPointerDown(event: PointerEvent) {
  if (event.button !== 0)
    return
  suppressClick = false
  dragState.active = true
  dragState.moved = false
  dragState.startX = event.clientX
  dragState.startY = event.clientY
  dragState.originX = launcherPosition.x
  dragState.originY = launcherPosition.y
  window.addEventListener('pointermove', onLauncherPointerMove)
  window.addEventListener('pointerup', onLauncherPointerUp)
  window.addEventListener('pointercancel', onLauncherPointerUp)
}

function onLauncherPointerMove(event: PointerEvent) {
  if (!dragState.active)
    return
  // 指针在窗口外释放时收不到 pointerup：无按键按下即视为结束拖拽
  if (event.buttons === 0) {
    onLauncherPointerUp()
    return
  }
  const deltaX = event.clientX - dragState.startX
  const deltaY = event.clientY - dragState.startY
  if (!dragState.moved && Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD)
    return
  dragState.moved = true
  launcherPosition.x = clampInRange(
    dragState.originX + deltaX,
    VIEWPORT_MARGIN,
    viewportWidth.value - LAUNCHER_SIZE - VIEWPORT_MARGIN,
  )
  launcherPosition.y = clampInRange(
    dragState.originY + deltaY,
    VIEWPORT_MARGIN,
    viewportHeight.value - LAUNCHER_SIZE - VIEWPORT_MARGIN,
  )
}

function onLauncherPointerUp() {
  if (!dragState.active)
    return
  dragState.active = false
  window.removeEventListener('pointermove', onLauncherPointerMove)
  window.removeEventListener('pointerup', onLauncherPointerUp)
  window.removeEventListener('pointercancel', onLauncherPointerUp)
  if (dragState.moved)
    suppressClick = true
}

function onLauncherClick() {
  if (suppressClick) {
    suppressClick = false
    return
  }
  if (panelOpen.value) {
    panelOpen.value = false
    return
  }
  // 手动打开时清掉上一次知识库上下文，保持开放式对话
  chatUi.clearContext()
  panelOpen.value = true
  nextTick(() => panelRef.value?.focusComposer())
}

function handleEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && panelOpen.value)
    panelOpen.value = false
}

/** 统一对话窗口：外部（如知识库）请求打开时带知识范围展开面板 */
watch(() => chatUi.open, (open) => {
  if (!open)
    return
  panelOpen.value = true
  nextTick(() => panelRef.value?.focusComposer())
}, { immediate: true })

watch(() => chatUi.requestId, () => {
  if (!chatUi.open)
    return
  panelOpen.value = true
  nextTick(() => panelRef.value?.focusComposer())
})

watch(panelOpen, (open) => {
  if (open)
    chatUi.open = true
  else if (chatUi.open)
    chatUi.open = false
})

watch([viewportWidth, viewportHeight], () => {
  launcherPosition.x = clampInRange(
    launcherPosition.x,
    VIEWPORT_MARGIN,
    viewportWidth.value - LAUNCHER_SIZE - VIEWPORT_MARGIN,
  )
  launcherPosition.y = clampInRange(
    launcherPosition.y,
    VIEWPORT_MARGIN,
    viewportHeight.value - LAUNCHER_SIZE - VIEWPORT_MARGIN,
  )
  panelSize.width = clampInRange(panelSize.width, panelLimits.value.minWidth, panelLimits.value.maxWidth)
  panelSize.height = clampInRange(panelSize.height, panelLimits.value.minHeight, panelLimits.value.maxHeight)
})

onMounted(() => window.addEventListener('keydown', handleEscape))

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEscape)
  window.removeEventListener('pointermove', onLauncherPointerMove)
  window.removeEventListener('pointerup', onLauncherPointerUp)
  window.removeEventListener('pointercancel', onLauncherPointerUp)
})
</script>

<template>
  <Transition name="chat-panel">
    <ChatPanel
      v-if="panelOpen"
      ref="panelRef"
      class="chat-assistant-panel"
      :resize-corner="resizeCorner"
      :style="panelStyle"
      @close="panelOpen = false"
      @resize="onPanelResize"
    />
  </Transition>

  <button
    type="button"
    class="chat-assistant-launcher"
    :style="launcherStyle"
    :title="$t(panelOpen ? 'chat.close' : 'chat.open')"
    :aria-label="$t(panelOpen ? 'chat.close' : 'chat.open')"
    :aria-expanded="panelOpen"
    @pointerdown="onLauncherPointerDown"
    @click="onLauncherClick"
  >
    <img :src="botAvatar" :alt="$t('chat.title')" draggable="false">
  </button>
</template>

<style scoped>
  .chat-assistant-launcher {
    position: fixed;
    z-index: 1201;
    width: 56px;
    height: 56px;
    padding: 0;
    overflow: hidden;
    cursor: grab;
    touch-action: none;
    user-select: none;
    border: none;
    border-radius: 9999px;
    background-color: transparent;
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22), 0 2px 6px rgba(0, 0, 0, 0.12);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
  }
  .chat-assistant-launcher:hover {
    transform: scale(1.06);
    box-shadow: 0 14px 30px rgba(0, 0, 0, 0.26), 0 2px 8px rgba(0, 0, 0, 0.14);
  }
  .chat-assistant-launcher:active {
    cursor: grabbing;
    transform: scale(1.02);
  }
  .chat-assistant-launcher img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }

  .chat-assistant-panel {
    position: fixed;
    z-index: 1200;
  }

  .chat-panel-enter-active,
  .chat-panel-leave-active {
    transition: opacity 0.18s ease, transform 0.18s ease;
  }
  .chat-panel-enter-from,
  .chat-panel-leave-to {
    opacity: 0;
    transform: translateY(8px) scale(0.98);
  }
</style>
