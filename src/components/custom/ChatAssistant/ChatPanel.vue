<script setup lang="ts">
import type { InputInst } from 'naive-ui'
import type { RealtimeChatMessage } from '@/store'
import botAvatar from '@/assets/images/chat-assistant.png'
import { uploadFile } from '@/service'
import { useAuthStore, useRealtimeStore } from '@/store'
import { useThemeVars } from 'naive-ui'
import { useI18n } from 'vue-i18n'

/** 待发送附件：选中即入列，发送时经文件服务上传并作为消息附件下发 */
interface ChatAttachment {
  key: string
  file: File
  /** 展示名：文件夹上传时保留相对路径 */
  name: string
  /** 文件夹内相对路径；普通文件为空 */
  path?: string
  status: 'pending' | 'uploading' | 'done' | 'error'
  fileId?: string
}

const props = defineProps<{
  /** 缩放把手位置：位于远离浮动图标的一角 */
  resizeCorner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
}>()

const emit = defineEmits<{
  close: []
  resize: [size: { width: number, height: number }]
}>()

const { t, te } = useI18n()
const themeVars = useThemeVars()
const authStore = useAuthStore()
const realtime = useRealtimeStore()

const draft = ref('')
const attachments = ref<ChatAttachment[]>([])
const submitting = ref(false)
const inputRef = ref<InputInst>()
const listRef = ref<HTMLElement>()
const panelRoot = ref<HTMLElement>()
let attachmentSeq = 0

/** 缩放拖拽状态：起手尺寸与方向由把手所在角决定 */
const resizeState = reactive({
  active: false,
  startX: 0,
  startY: 0,
  width: 0,
  height: 0,
  signX: 1,
  signY: 1,
})

/** 输入框最少 3 行，超过 8 行内部滚动 */
const inputAutosize = { minRows: 3, maxRows: 8 }

const messages = computed(() => realtime.chat.messages)
const conversations = computed(() => realtime.chat.conversations)
const activeId = computed(() => realtime.chat.activeId)
const chatError = computed(() => realtime.chat.lastError)
const busy = computed(() => realtime.chat.busy)
const connected = computed(() => realtime.status === 'open')
const canCompose = computed(() => authStore.isLogin)
const hasInput = computed(() => Boolean(draft.value.trim()) || attachments.value.length > 0)
const canSend = computed(() => canCompose.value && hasInput.value && !busy.value && !submitting.value)

/** 会话项配色：当前会话高亮，其余使用次级文字色 */
const activeConversationStyle = computed(() => ({
  backgroundColor: `color-mix(in srgb, ${themeVars.value.primaryColor} 14%, transparent)`,
  color: themeVars.value.textColor1,
}))
const idleConversationStyle = computed(() => ({ color: themeVars.value.textColor2 }))

const statusText = computed(() => {
  if (!canCompose.value)
    return t('chat.loginRequired')
  if (realtime.status === 'open')
    return busy.value ? t('chat.replying') : t('chat.online')
  if (realtime.status === 'closed')
    return t('chat.offline')
  return t('chat.connecting')
})

const statusColor = computed(() => {
  if (!canCompose.value)
    return themeVars.value.textColor3
  if (realtime.status === 'open')
    return busy.value ? themeVars.value.warningColor : themeVars.value.successColor
  if (realtime.status === 'closed')
    return themeVars.value.errorColor
  return themeVars.value.warningColor
})

/** 消息或流式内容变化后自动贴底 */
const scrollKey = computed(() => {
  const last = messages.value[messages.value.length - 1]
  return last
    ? `${messages.value.length}:${last.content.length}:${last.attachments?.length ?? 0}:${last.status}`
    : '0'
})

watch(scrollKey, () => nextTick(scrollToBottom), { flush: 'post' })
onMounted(scrollToBottom)

/** 签名链接有时效：回到窗口时刷新一次，避免过期后附件不可点 */
function onWindowFocus() {
  if (authStore.isLogin)
    void realtime.refreshAttachmentLinks()
}
onMounted(() => window.addEventListener('focus', onWindowFocus))
onBeforeUnmount(() => window.removeEventListener('focus', onWindowFocus))

function scrollToBottom() {
  const list = listRef.value
  if (list)
    list.scrollTop = list.scrollHeight
}

function focusComposer() {
  inputRef.value?.focus()
}

function onResizePointerDown(event: PointerEvent) {
  if (event.button !== 0)
    return
  const root = panelRoot.value
  if (!root)
    return
  const rect = root.getBoundingClientRect()
  resizeState.active = true
  resizeState.startX = event.clientX
  resizeState.startY = event.clientY
  resizeState.width = rect.width
  resizeState.height = rect.height
  // 把手在右 / 下侧时位移直接增大，在左 / 上侧时反向
  resizeState.signX = props.resizeCorner.endsWith('right') ? 1 : -1
  resizeState.signY = props.resizeCorner.startsWith('bottom') ? 1 : -1
  window.addEventListener('pointermove', onResizePointerMove)
  window.addEventListener('pointerup', onResizePointerUp)
  window.addEventListener('pointercancel', onResizePointerUp)
  event.preventDefault()
}

function onResizePointerMove(event: PointerEvent) {
  if (!resizeState.active)
    return
  // 指针在窗口外释放时收不到 pointerup：无按键按下即视为结束
  if (event.buttons === 0) {
    onResizePointerUp()
    return
  }
  emit('resize', {
    width: resizeState.width + (event.clientX - resizeState.startX) * resizeState.signX,
    height: resizeState.height + (event.clientY - resizeState.startY) * resizeState.signY,
  })
}

function onResizePointerUp() {
  if (!resizeState.active)
    return
  resizeState.active = false
  window.removeEventListener('pointermove', onResizePointerMove)
  window.removeEventListener('pointerup', onResizePointerUp)
  window.removeEventListener('pointercancel', onResizePointerUp)
}

function onComposerKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing)
    return
  event.preventDefault()
  void handleSend()
}

function bubbleStyle(message: RealtimeChatMessage) {
  if (message.status === 'error') {
    return {
      backgroundColor: `color-mix(in srgb, ${themeVars.value.errorColor} 12%, transparent)`,
      color: themeVars.value.errorColor,
    }
  }
  if (message.role === 'user') {
    return {
      backgroundColor: `color-mix(in srgb, ${themeVars.value.primaryColor} 14%, transparent)`,
      color: themeVars.value.textColor1,
    }
  }
  return {
    backgroundColor: themeVars.value.actionColor,
    color: themeVars.value.textColor1,
  }
}

function errorText(error: RealtimeChatMessage['error']) {
  if (!error)
    return t('chat.error.generic')
  const key = `chat.error.${error.code}`
  if (te(key))
    return t(key)
  return error.message || t('chat.error.generic')
}

function pickAttachments(kind: 'file' | 'folder') {
  if (!canCompose.value || submitting.value)
    return
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = true
  if (kind === 'folder')
    input.webkitdirectory = true
  input.onchange = () => addAttachments(Array.from(input.files ?? []))
  input.click()
}

function addAttachments(files: File[]) {
  // 同一文件重复选择时按「路径 + 大小 + 修改时间」去重
  const existing = new Set(attachments.value.map(item => `${item.name}:${item.file.size}:${item.file.lastModified}`))
  files.forEach((file) => {
    const name = file.webkitRelativePath || file.name
    const dedupeKey = `${name}:${file.size}:${file.lastModified}`
    if (existing.has(dedupeKey))
      return
    existing.add(dedupeKey)
    attachments.value.push({
      key: `attachment-${Date.now()}-${attachmentSeq++}`,
      file,
      name,
      path: file.webkitRelativePath || undefined,
      status: 'pending',
    })
  })
}

function removeAttachment(key: string) {
  if (submitting.value)
    return
  attachments.value = attachments.value.filter(item => item.key !== key)
}

/** 上传全部附件；任一失败即中止本次发送并保留已选附件 */
async function uploadAttachments() {
  const uploaded: Ws.ChatAttachment[] = []
  for (const item of attachments.value) {
    if (item.status === 'done' && item.fileId) {
      uploaded.push(displayAttachment(item))
      continue
    }
    item.status = 'uploading'
    const formData = new FormData()
    formData.append('file', item.file)
    try {
      const res = await uploadFile(formData)
      if (!res.isSuccess || !res.data) {
        item.status = 'error'
        window.$message.error(t('chat.uploadFailed'))
        return null
      }
      item.status = 'done'
      item.fileId = res.data.id
      uploaded.push(displayAttachment(item))
    }
    catch {
      item.status = 'error'
      window.$message.error(t('chat.uploadFailed'))
      return null
    }
  }
  return uploaded
}

/** 上传结果转展示快照：本地回显不签发链接，刷新历史后由服务端补齐 */
function displayAttachment(item: ChatAttachment): Ws.ChatAttachment {
  return {
    fileId: item.fileId!,
    name: item.name,
    mime: item.file.type || null,
    size: item.file.size,
    path: item.path ?? null,
  }
}

async function handleSend() {
  if (!canSend.value)
    return
  submitting.value = true
  try {
    const uploaded = await uploadAttachments()
    if (!uploaded)
      return
    const content = draft.value.trim()
    if (!content && !uploaded.length)
      return
    const requestId = realtime.sendChat(content, uploaded)
    if (!requestId)
      return
    draft.value = ''
    attachments.value = []
  }
  finally {
    submitting.value = false
  }
}

function handleStop() {
  realtime.cancelChat()
}

function handleNewConversation() {
  if (!realtime.newConversation())
    return
  nextTick(() => inputRef.value?.focus())
}

function handleOpenConversation(id: string) {
  if (!realtime.openConversation(id))
    return
  nextTick(scrollToBottom)
}

onBeforeUnmount(onResizePointerUp)

defineExpose({ focusComposer })
</script>

<template>
  <section
    ref="panelRoot"
    class="chat-panel"
    :class="{ 'chat-panel-resizing': resizeState.active }"
    :style="{ backgroundColor: themeVars.cardColor, borderColor: themeVars.borderColor }"
  >
    <header
      class="flex items-center gap-3 px-3 py-2.5"
      :style="{ borderBottom: `1px solid ${themeVars.borderColor}` }"
    >
      <img :src="botAvatar" :alt="$t('chat.title')" class="h-9 w-9 shrink-0 rounded-full object-cover">
      <div class="min-w-0 flex-1">
        <div class="truncate text-sm font-medium" :style="{ color: themeVars.textColor1 }">
          {{ $t('chat.title') }}
        </div>
        <div class="mt-0.5 flex items-center gap-1 text-xs" :style="{ color: statusColor }">
          <span class="h-1.5 w-1.5 rounded-full" :style="{ backgroundColor: statusColor }" />
          {{ statusText }}
        </div>
      </div>
      <n-button quaternary circle size="small" :title="$t('chat.close')" @click="emit('close')">
        <template #icon>
          <icon-park-outline-close />
        </template>
      </n-button>
    </header>

    <div class="chat-body">
      <aside class="chat-sidebar" :style="{ borderColor: themeVars.borderColor }">
        <div class="chat-sidebar-head">
          <span class="chat-sidebar-title" :style="{ color: themeVars.textColor3 }">
            {{ $t('chat.conversation.title') }}
          </span>
          <n-button
            quaternary
            circle
            size="tiny"
            :title="$t('chat.conversation.new')"
            :disabled="busy"
            @click="handleNewConversation"
          >
            <template #icon>
              <icon-park-outline-plus />
            </template>
          </n-button>
        </div>
        <div class="chat-conversations">
          <button
            v-if="!activeId"
            type="button"
            class="chat-conversation"
            :style="activeConversationStyle"
            :title="$t('chat.conversation.defaultTitle')"
            @click="handleNewConversation"
          >
            {{ $t('chat.conversation.defaultTitle') }}
          </button>
          <button
            v-for="conversation in conversations"
            :key="conversation.id"
            type="button"
            class="chat-conversation"
            :style="conversation.id === activeId ? activeConversationStyle : idleConversationStyle"
            :title="conversation.title"
            :disabled="busy"
            @click="handleOpenConversation(conversation.id)"
          >
            {{ conversation.title }}
          </button>
        </div>
      </aside>

      <div class="chat-main">
        <div v-if="chatError" class="chat-error" :style="{ color: themeVars.errorColor }">
          {{ errorText(chatError) }}
        </div>

        <div ref="listRef" class="min-h-0 flex-1 overflow-y-auto px-3 py-3" role="log" aria-live="polite">
          <div v-if="!messages.length" class="h-full flex-col-center gap-3 px-6 text-center">
            <img :src="botAvatar" :alt="$t('chat.title')" class="h-16 w-16 rounded-full object-cover">
            <div class="text-base font-medium" :style="{ color: themeVars.textColor1 }">
              {{ $t('chat.welcomeTitle') }}
            </div>
            <div class="text-xs leading-relaxed" :style="{ color: themeVars.textColor3 }">
              {{ $t('chat.welcomeTip') }}
            </div>
          </div>

          <div v-else class="flex flex-col gap-3">
            <div
              v-for="message in messages"
              :key="message.id"
              class="flex items-start gap-2"
              :class="{ 'flex-row-reverse': message.role === 'user' }"
            >
              <img
                v-if="message.role === 'assistant'"
                :src="botAvatar"
                :alt="$t('chat.title')"
                class="h-7 w-7 shrink-0 rounded-full object-cover"
              >
              <div
                class="chat-bubble"
                :class="{ 'chat-bubble-user': message.role === 'user' }"
                :style="bubbleStyle(message)"
              >
                <template v-if="message.status === 'error'">
                  {{ errorText(message.error) }}
                </template>
                <template v-else-if="message.status === 'pending' && !message.content">
                  <span v-if="connected" class="typing">
                    <i /><i /><i />
                  </span>
                  <span v-else class="text-xs">{{ $t('chat.waitingConnection') }}</span>
                </template>
                <template v-else-if="message.status === 'done' && !message.content && !message.attachments?.length">
                  {{ $t('chat.emptyReply') }}
                </template>
                <template v-else>
                  <span v-if="message.content" class="whitespace-pre-wrap break-words">{{ message.content }}</span>
                  <span v-if="message.status === 'streaming'" class="stream-cursor" />
                </template>
                <div v-if="message.attachments?.length" class="chat-attachments">
                  <template v-for="file in message.attachments" :key="file.fileId">
                    <a
                      v-if="file.fileUrl"
                      class="chat-attachment"
                      :href="file.fileUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                      :title="file.path || file.name"
                    >
                      <icon-park-outline-file-text class="shrink-0" />
                      <span class="truncate">{{ file.name }}</span>
                    </a>
                    <span
                      v-else
                      class="chat-attachment chat-attachment-disabled"
                      :title="file.path || file.name"
                    >
                      <icon-park-outline-file-text class="shrink-0" />
                      <span class="truncate">{{ file.name }}</span>
                    </span>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="shrink-0 p-3 pt-2" :style="{ borderTop: `1px solid ${themeVars.borderColor}` }">
          <div v-if="attachments.length" class="mb-2 flex flex-wrap gap-1">
            <n-tag
              v-for="item in attachments"
              :key="item.key"
              size="small"
              :closable="!submitting"
              :type="item.status === 'error' ? 'error' : 'default'"
              :title="item.name"
              @close="removeAttachment(item.key)"
            >
              <template #icon>
                <icon-park-outline-file-text />
              </template>
              <span class="inline-block max-w-150px truncate align-bottom">{{ item.name }}</span>
            </n-tag>
          </div>

          <n-input
            ref="inputRef"
            v-model:value="draft"
            type="textarea"
            :autosize="inputAutosize"
            :resizable="false"
            :disabled="!canCompose || submitting"
            :placeholder="canCompose ? $t('chat.inputPlaceholder') : $t('chat.loginRequired')"
            @keydown="onComposerKeydown"
          />

          <div class="mt-2 flex items-center gap-1">
            <n-button
              quaternary
              circle
              size="small"
              :title="$t('chat.attachFile')"
              :disabled="!canCompose || submitting"
              @click="pickAttachments('file')"
            >
              <template #icon>
                <icon-park-outline-paperclip />
              </template>
            </n-button>
            <n-button
              quaternary
              circle
              size="small"
              :title="$t('chat.attachFolder')"
              :disabled="!canCompose || submitting"
              @click="pickAttachments('folder')"
            >
              <template #icon>
                <icon-park-outline-folder-open />
              </template>
            </n-button>
            <span class="ml-1 min-w-0 flex-1 truncate text-xs" :style="{ color: themeVars.textColor3 }">
              {{ $t('chat.sendHint') }}
            </span>
            <n-button v-if="busy" size="small" type="warning" ghost @click="handleStop">
              <template #icon>
                <icon-park-outline-pause />
              </template>
              {{ $t('chat.stop') }}
            </n-button>
            <n-button
              v-else
              size="small"
              type="primary"
              :disabled="!canSend"
              :loading="submitting"
              @click="handleSend"
            >
              <template #icon>
                <icon-park-outline-send />
              </template>
              {{ $t('chat.send') }}
            </n-button>
          </div>
        </div>
      </div>
    </div>

    <button
      type="button"
      tabindex="-1"
      class="chat-resize"
      :class="resizeCorner"
      :title="$t('chat.resize')"
      :aria-label="$t('chat.resize')"
      @pointerdown="onResizePointerDown"
    />
  </section>
</template>

<style scoped>
  .chat-panel {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid;
    border-radius: 16px;
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.22);
  }

  .chat-panel-resizing {
    user-select: none;
  }

  .chat-body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  .chat-sidebar {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    width: 150px;
    border-right: 1px solid;
  }

  .chat-sidebar-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    padding: 8px 6px 4px 12px;
  }

  .chat-sidebar-title {
    font-size: 12px;
    font-weight: 500;
  }

  .chat-conversations {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-height: 0;
    padding: 2px 6px 8px;
    overflow-y: auto;
  }

  .chat-conversation {
    width: 100%;
    padding: 6px 8px;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.5;
    color: inherit;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
    background: transparent;
    border: none;
    border-radius: 8px;
    transition: background-color 0.15s ease;
  }

  .chat-conversation:hover:not(:disabled) {
    background-color: color-mix(in srgb, currentColor 8%, transparent);
  }

  .chat-conversation:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  .chat-main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .chat-error {
    padding: 6px 12px 0;
    font-size: 12px;
  }

  /* 缩放把手：贴在与浮动图标相对的一角，拖动使面板向外生长 */
  .chat-resize {
    position: absolute;
    z-index: 5;
    width: 18px;
    height: 18px;
    padding: 0;
    background: transparent;
    border: none;
    opacity: 0.45;
    transition: opacity 0.2s ease;
    touch-action: none;
  }
  .chat-resize:hover {
    opacity: 1;
  }
  .chat-resize::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    width: 8px;
    height: 8px;
    border-right: 2px solid currentColor;
    border-bottom: 2px solid currentColor;
    transform: translate(-50%, -50%);
  }
  .chat-resize.top-left {
    top: 2px;
    left: 2px;
    cursor: nwse-resize;
  }
  .chat-resize.top-left::after {
    transform: translate(-50%, -50%) rotate(180deg);
  }
  .chat-resize.top-right {
    top: 2px;
    right: 2px;
    cursor: nesw-resize;
  }
  .chat-resize.top-right::after {
    transform: translate(-50%, -50%) rotate(-90deg);
  }
  .chat-resize.bottom-left {
    bottom: 2px;
    left: 2px;
    cursor: nesw-resize;
  }
  .chat-resize.bottom-left::after {
    transform: translate(-50%, -50%) rotate(90deg);
  }
  .chat-resize.bottom-right {
    bottom: 2px;
    right: 2px;
    cursor: nwse-resize;
  }

  .chat-bubble {
    max-width: 82%;
    padding: 8px 12px;
    font-size: 13px;
    line-height: 1.6;
    word-break: break-word;
    border-radius: 12px;
    border-top-left-radius: 4px;
  }
  .chat-bubble-user {
    border-top-left-radius: 12px;
    border-top-right-radius: 4px;
  }

  .chat-attachments {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 6px;
  }
  .chat-attachment {
    display: flex;
    align-items: center;
    gap: 4px;
    max-width: 100%;
    padding: 3px 8px;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.5;
    color: inherit;
    text-decoration: none;
    background-color: color-mix(in srgb, currentColor 8%, transparent);
    border-radius: 6px;
  }
  .chat-attachment:hover {
    background-color: color-mix(in srgb, currentColor 14%, transparent);
  }
  .chat-attachment-disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  .typing {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    height: 18px;
  }
  .typing i {
    width: 6px;
    height: 6px;
    background-color: currentColor;
    border-radius: 50%;
    opacity: 0.3;
    animation: chat-typing 1.2s infinite ease-in-out;
  }
  .typing i:nth-child(2) {
    animation-delay: 0.15s;
  }
  .typing i:nth-child(3) {
    animation-delay: 0.3s;
  }

  .stream-cursor {
    display: inline-block;
    width: 2px;
    height: 1em;
    margin-left: 2px;
    vertical-align: text-bottom;
    background-color: currentColor;
    animation: chat-cursor 1s steps(2) infinite;
  }

  @keyframes chat-typing {
    0%,
    60%,
    100% {
      opacity: 0.25;
      transform: translateY(0);
    }
    30% {
      opacity: 1;
      transform: translateY(-3px);
    }
  }

  @keyframes chat-cursor {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0;
    }
  }
</style>
