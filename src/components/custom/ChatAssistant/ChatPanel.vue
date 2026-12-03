<script setup lang="ts">
import type { InputInst } from 'naive-ui'
import type { RealtimeChatMessage, RealtimeCitation, RealtimeConversation } from '@/store'
import botAvatar from '@/assets/images/chat-assistant.png'
import { uploadFile } from '@/service'
import { useAppStore, useAuthStore, useChatUiStore, useRealtimeStore } from '@/store'
import DOMPurify from 'dompurify'
import { MdPreview } from 'md-editor-v3'
import { useThemeVars } from 'naive-ui'
import { useI18n } from 'vue-i18n'

import 'md-editor-v3/lib/style.css'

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
const appStore = useAppStore()
const authStore = useAuthStore()
const realtime = useRealtimeStore()
const chatUi = useChatUiStore()
const router = useRouter()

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

/** 知识库只是 agent 的一个能力入口：外部打开时预填提示词，不强制对话范围 */
watch(() => chatUi.requestId, () => {
  const prompt = chatUi.consumePrompt()
  if (!prompt)
    return
  draft.value = prompt
  nextTick(() => inputRef.value?.focus())
}, { immediate: true })

/** 消息或流式内容变化后自动贴底：正文、推理与工具轨迹任一变化都要跟随 */
const scrollKey = computed(() => {
  const last = messages.value[messages.value.length - 1]
  if (!last)
    return '0'
  const tools = last.toolSteps
    ?.map(step => `${step.id}:${step.status}:${step.result?.length ?? 0}`)
    .join('|') ?? ''
  return `${messages.value.length}:${last.content.length}:${last.reasoning?.length ?? 0}:${tools}:${last.attachments?.length ?? 0}:${last.status}`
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

/** 折叠状态：推理按消息记录，工具明细按「消息 + 调用」记录 */
const expandedReasoning = reactive(new Set<string>())
const expandedTools = reactive(new Set<string>())

function toggleReasoning(id: string) {
  if (expandedReasoning.has(id))
    expandedReasoning.delete(id)
  else
    expandedReasoning.add(id)
}

/** 推理区默认折叠；流式且正文尚未开始时自动展开，便于观察思考进度 */
function isReasoningOpen(message: RealtimeChatMessage) {
  return expandedReasoning.has(message.id) || (message.status === 'streaming' && !message.content)
}

function toggleTool(messageId: string, stepId: string) {
  const key = `${messageId}:${stepId}`
  if (expandedTools.has(key))
    expandedTools.delete(key)
  else
    expandedTools.add(key)
}

function isToolOpen(messageId: string, stepId: string) {
  return expandedTools.has(`${messageId}:${stepId}`)
}

/** 工具入参格式化：对象转 JSON，字符串原样展示 */
function argumentText(value: unknown) {
  if (value === undefined || value === null || value === '')
    return ''
  if (typeof value === 'string')
    return value
  try {
    return JSON.stringify(value, null, 2)
  }
  catch {
    return String(value)
  }
}

/** 是否已有可见内容：推理与工具轨迹也算，避免同时展示「无内容」 */
function hasBody(message: RealtimeChatMessage) {
  return Boolean(message.content || message.reasoning || message.toolSteps?.length || message.attachments?.length)
}

/** 非正常结束的停止原因文案：completed / cancelled 不额外提示 */
function stopText(message: RealtimeChatMessage) {
  const status = message.stopStatus
  if (!status || status === 'completed' || status === 'cancelled')
    return ''
  const key = `chat.stopReason.${status}`
  return te(key) ? t(key) : status
}

/** Markdown 预览净化：模型输出视为不可信内容，移除脚本、内联样式与危险嵌入 */
function sanitizeHtml(html: string) {
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: ['style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select'],
    FORBID_ATTR: ['style'],
  })
}

/** 预览内链接统一新窗口打开，避免 Markdown 链接把 SPA 当前页跳走 */
function onMarkdownClick(event: MouseEvent) {
  const anchor = (event.target as HTMLElement | null)?.closest('a')
  if (!anchor)
    return
  const href = anchor.getAttribute('href')
  if (!href || href.startsWith('#'))
    return
  event.preventDefault()
  window.open(href, '_blank', 'noopener,noreferrer')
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

/** 引用回链：跳到知识库管理页并定位空间 / 目录 / 文档 */
function openCitation(citation: RealtimeCitation) {
  if (!citation.spaceId || !citation.docId || !router.hasRoute('knowledgeLibrary')) {
    window.$message.info(t('chat.citationUnavailable'))
    return
  }
  router.push({
    path: '/knowledge/library',
    query: {
      spaceId: citation.spaceId,
      folderId: citation.folderId,
      docId: citation.docId,
    },
  })
}

/** 会话标题：后端初始占位标题按界面语言本地化展示 */
function conversationTitle(conversation: RealtimeConversation) {
  return conversation.titlePending ? t('chat.conversation.defaultTitle') : conversation.title
}

/** 删除会话：二次确认后由服务端校验归属并执行，成功回执再移除列表项 */
function handleDeleteConversation(id: string, title: string) {
  if (busy.value)
    return
  window.$dialog.warning({
    title: t('chat.conversation.deleteTitle'),
    content: t('chat.conversation.deleteConfirm', { title }),
    positiveText: t('common.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: () => {
      realtime.deleteConversation(id)
    },
  })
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

    <div class="chat-capability-hint" :style="{ borderBottom: `1px solid ${themeVars.borderColor}`, color: themeVars.textColor3 }">
      <icon-park-outline-book-one />
      <span>{{ $t('chat.capabilityHint') }}</span>
    </div>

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
          <div
            v-for="conversation in conversations"
            :key="conversation.id"
            class="chat-conversation-row"
            :style="conversation.id === activeId ? activeConversationStyle : idleConversationStyle"
          >
            <button
              type="button"
              class="chat-conversation"
              :title="conversationTitle(conversation)"
              :disabled="busy"
              @click="handleOpenConversation(conversation.id)"
            >
              {{ conversationTitle(conversation) }}
            </button>
            <button
              type="button"
              class="chat-conversation-delete"
              :title="$t('chat.conversation.delete')"
              :style="{ color: themeVars.errorColor }"
              :disabled="busy"
              @click.stop="handleDeleteConversation(conversation.id, conversationTitle(conversation))"
            >
              <icon-park-outline-delete />
            </button>
          </div>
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
                <div v-if="message.toolSteps?.length" class="chat-tools">
                  <div v-for="step in message.toolSteps" :key="step.id" class="chat-tool">
                    <button
                      type="button"
                      class="chat-tool-head"
                      :title="$t('chat.tool.toggle')"
                      @click="toggleTool(message.id, step.id)"
                    >
                      <icon-park-outline-loading
                        v-if="step.status === 'calling'"
                        class="chat-tool-icon chat-tool-spin"
                      />
                      <icon-park-outline-check v-else class="chat-tool-icon" />
                      <span class="chat-tool-name">{{ step.name }}</span>
                      <span class="chat-tool-label">
                        {{ step.status === 'calling' ? $t('chat.tool.running') : $t('chat.tool.done') }}
                      </span>
                      <icon-park-outline-down
                        class="chat-tool-chevron"
                        :class="{ 'chat-tool-chevron-open': isToolOpen(message.id, step.id) }"
                      />
                    </button>
                    <div v-if="isToolOpen(message.id, step.id)" class="chat-tool-detail">
                      <div class="chat-tool-label">
                        {{ $t('chat.tool.arguments') }}
                      </div>
                      <pre class="chat-tool-code">{{ argumentText(step.arguments) || $t('chat.tool.emptyArguments') }}</pre>
                      <div class="chat-tool-label">
                        {{ $t('chat.tool.result') }}
                      </div>
                      <pre class="chat-tool-code">{{ step.result || $t('chat.tool.emptyResult') }}</pre>
                    </div>
                  </div>
                </div>

                <div v-if="message.reasoning" class="chat-reasoning">
                  <button
                    type="button"
                    class="chat-reasoning-toggle"
                    :title="$t('chat.reasoning.toggle')"
                    @click="toggleReasoning(message.id)"
                  >
                    <span>
                      {{ message.status === 'streaming' && !message.content ? $t('chat.reasoning.thinking') : $t('chat.reasoning.title') }}
                    </span>
                    <icon-park-outline-down
                      class="chat-tool-chevron"
                      :class="{ 'chat-tool-chevron-open': isReasoningOpen(message) }"
                    />
                  </button>
                  <pre v-if="isReasoningOpen(message)" class="chat-reasoning-body">{{ message.reasoning }}</pre>
                </div>

                <template v-if="message.status === 'error'">
                  <span class="chat-error-text">{{ errorText(message.error) }}</span>
                </template>
                <template v-else-if="message.status === 'pending' && !hasBody(message)">
                  <span v-if="connected" class="typing">
                    <i /><i /><i />
                  </span>
                  <span v-else class="text-xs">{{ $t('chat.waitingConnection') }}</span>
                </template>
                <template v-else-if="message.status === 'done' && !hasBody(message)">
                  {{ $t('chat.emptyReply') }}
                </template>
                <template v-else>
                  <div
                    v-if="message.role === 'assistant' && message.content"
                    class="chat-markdown"
                    @click="onMarkdownClick"
                  >
                    <MdPreview
                      :id="`chat-md-${message.id}`"
                      :model-value="message.content"
                      :theme="appStore.colorMode"
                      :sanitize="sanitizeHtml"
                      :no-mermaid="true"
                      :no-katex="true"
                      :no-img-zoom-in="true"
                    />
                  </div>
                  <span v-else-if="message.content" class="whitespace-pre-wrap break-words">{{ message.content }}</span>
                  <span v-if="message.status === 'streaming'" class="stream-cursor" />
                </template>

                <div v-if="message.citations?.length" class="chat-citations">
                  <div class="chat-citations-label">
                    {{ $t('chat.citations', { count: message.citations.length }) }}
                  </div>
                  <button
                    v-for="(citation, index) in message.citations"
                    :key="citation.chunkId || index"
                    type="button"
                    class="chat-citation"
                    :title="citation.snippet || citation.title"
                    @click="openCitation(citation)"
                  >
                    <span class="chat-citation-top">
                      <span class="chat-citation-title">{{ citation.title }}</span>
                      <span v-if="citation.score != null" class="chat-score">
                        {{ $t('chat.citationScore', { score: citation.score }) }}
                      </span>
                    </span>
                    <span v-if="citation.path" class="chat-citation-path">
                      {{ citation.path }}
                    </span>
                  </button>
                </div>

                <div v-if="message.usage || stopText(message)" class="chat-meta">
                  <span v-if="message.usage">
                    {{ $t('chat.usageValue', { input: message.usage.input, output: message.usage.output, total: message.usage.total }) }}
                  </span>
                  <span v-if="stopText(message)">{{ stopText(message) }}</span>
                </div>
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

  .chat-capability-hint {
    display: flex;
    flex: none;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    font-size: 12px;
  }

  .chat-capability-hint svg {
    flex: none;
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

  .chat-conversation-row {
    display: flex;
    align-items: center;
    border-radius: 8px;
    transition: background-color 0.15s ease;
  }

  .chat-conversation-row:hover {
    background-color: color-mix(in srgb, currentColor 8%, transparent);
  }

  .chat-conversation-row .chat-conversation {
    flex: 1;
    width: auto;
    min-width: 0;
  }

  .chat-conversation-delete {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    margin-right: 2px;
    padding: 0;
    font-size: 8px;
    cursor: pointer;
    background: transparent;
    border: none;
    border-radius: 6px;
    opacity: 0.75;
    transition: opacity 0.15s ease, background-color 0.15s ease;
  }

  .chat-conversation-delete:hover:not(:disabled) {
    background-color: color-mix(in srgb, currentColor 12%, transparent);
    opacity: 1;
  }

  .chat-conversation-delete:disabled {
    cursor: not-allowed;
    opacity: 0.25;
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

  /* 工具调用轨迹：气泡内的紧凑列表，按调用顺序展示 */
  .chat-tools {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: 6px;
  }
  .chat-tool {
    background-color: color-mix(in srgb, currentColor 6%, transparent);
    border-radius: 8px;
  }
  .chat-tool-head {
    display: flex;
    gap: 6px;
    align-items: center;
    width: 100%;
    padding: 5px 8px;
    font-size: 12px;
    line-height: 1.5;
    color: inherit;
    text-align: left;
    cursor: pointer;
    background: transparent;
    border: none;
    border-radius: 8px;
  }
  .chat-tool-head:hover {
    background-color: color-mix(in srgb, currentColor 8%, transparent);
  }
  .chat-tool-icon {
    flex-shrink: 0;
    opacity: 0.75;
  }
  .chat-tool-spin {
    animation: chat-tool-spin 1s linear infinite;
  }
  .chat-tool-name {
    min-width: 0;
    overflow: hidden;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chat-tool-label {
    flex-shrink: 0;
    font-size: 11px;
    opacity: 0.65;
  }
  .chat-tool-chevron {
    flex-shrink: 0;
    margin-left: auto;
    opacity: 0.55;
    transition: transform 0.15s ease;
  }
  .chat-tool-chevron-open {
    transform: rotate(180deg);
  }
  .chat-tool-detail {
    padding: 0 8px 8px;
  }
  .chat-tool-code {
    max-height: 160px;
    margin: 2px 0 6px;
    padding: 6px 8px;
    overflow: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    line-height: 1.5;
    word-break: break-all;
    white-space: pre-wrap;
    background-color: color-mix(in srgb, currentColor 6%, transparent);
    border-radius: 6px;
  }
  .chat-tool-code:last-child {
    margin-bottom: 0;
  }

  /* 推理过程：折叠区与正文视觉分离 */
  .chat-reasoning {
    margin-bottom: 6px;
  }
  .chat-reasoning-toggle {
    display: flex;
    gap: 6px;
    align-items: center;
    width: 100%;
    padding: 4px 8px;
    font-size: 12px;
    color: inherit;
    cursor: pointer;
    background-color: color-mix(in srgb, currentColor 6%, transparent);
    border: none;
    border-radius: 8px;
  }
  .chat-reasoning-toggle:hover {
    background-color: color-mix(in srgb, currentColor 10%, transparent);
  }
  .chat-reasoning-body {
    max-height: 200px;
    margin: 4px 0 0;
    padding: 6px 8px;
    overflow: auto;
    font-family: inherit;
    font-size: 12px;
    line-height: 1.6;
    word-break: break-word;
    white-space: pre-wrap;
    opacity: 0.8;
  }

  .chat-error-text {
    display: block;
  }

  .chat-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 6px;
    font-size: 11px;
    opacity: 0.6;
  }

  .chat-citations {
    margin-top: 8px;
  }

  .chat-citations-label {
    margin-bottom: 4px;
    font-size: 11px;
    opacity: 0.6;
  }

  .chat-citation {
    display: block;
    width: 100%;
    margin-top: 4px;
    padding: 6px 8px;
    border: none;
    background-color: color-mix(in srgb, currentColor 8%, transparent);
    border-radius: 6px;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .chat-citation:hover {
    background-color: color-mix(in srgb, currentColor 14%, transparent);
  }

  .chat-citation-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    font-size: 12px;
  }

  .chat-citation-title {
    font-weight: 500;
  }

  .chat-score {
    flex: none;
    font-size: 12px;
    opacity: 0.8;
  }

  .chat-citation-path {
    display: block;
    margin-top: 2px;
    font-size: 12px;
    opacity: 0.7;
  }

  /* Markdown 预览：复用 md-editor-v3，去掉编辑器外壳，只保留正文排版 */
  .chat-markdown {
    font-size: 13px;
    line-height: 1.6;
  }
  .chat-markdown :deep(.md-editor) {
    color: inherit;
    background: transparent;
    border: none;
  }
  .chat-markdown :deep(.md-editor-preview) {
    padding: 0;
    font-size: 13px;
    word-break: break-word;
  }
  .chat-markdown :deep(.md-editor-preview-wrapper) {
    overflow: visible;
  }
  .chat-markdown :deep(.md-editor-preview > :first-child) {
    margin-top: 0;
  }
  .chat-markdown :deep(.md-editor-preview > :last-child) {
    margin-bottom: 0;
  }
  .chat-markdown :deep(.md-editor-preview p) {
    margin: 0 0 8px;
  }
  .chat-markdown :deep(.md-editor-preview h1),
  .chat-markdown :deep(.md-editor-preview h2),
  .chat-markdown :deep(.md-editor-preview h3),
  .chat-markdown :deep(.md-editor-preview h4) {
    margin: 12px 0 6px;
    font-weight: 600;
    line-height: 1.4;
  }
  .chat-markdown :deep(.md-editor-preview h1) {
    font-size: 18px;
  }
  .chat-markdown :deep(.md-editor-preview h2) {
    font-size: 16px;
  }
  .chat-markdown :deep(.md-editor-preview h3) {
    font-size: 14px;
  }
  .chat-markdown :deep(.md-editor-preview ul),
  .chat-markdown :deep(.md-editor-preview ol) {
    margin: 0 0 8px;
    padding-left: 20px;
  }
  .chat-markdown :deep(.md-editor-preview li) {
    margin: 2px 0;
  }
  .chat-markdown :deep(.md-editor-preview pre) {
    margin: 0 0 8px;
    border-radius: 8px;
  }
  .chat-markdown :deep(.md-editor-preview code) {
    font-size: 12px;
  }
  .chat-markdown :deep(.md-editor-preview blockquote) {
    margin: 0 0 8px;
    padding-left: 10px;
    border-left: 3px solid color-mix(in srgb, currentColor 30%, transparent);
    opacity: 0.85;
  }
  .chat-markdown :deep(.md-editor-preview table) {
    display: block;
    max-width: 100%;
    overflow-x: auto;
  }
  .chat-markdown :deep(.md-editor-preview img) {
    max-width: 100%;
  }
  .chat-markdown :deep(.md-editor-preview a) {
    color: var(--primary-color, currentColor);
    text-decoration: underline;
  }

  @keyframes chat-tool-spin {
    to {
      transform: rotate(360deg);
    }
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
