import { fetchAttachmentLinks } from '@/service'
import {
  CHAT_SUBTYPE,
  MESSAGE_TYPE,
  parseChatConversationDeletedPayload,
  parseChatConversationsPayload,
  parseChatConversationTitlePayload,
  parseChatDeltaPayload,
  parseChatDonePayload,
  parseChatErrorPayload,
  parseChatHistoryPayload,
  parseChatStartedPayload,
  parseKickPayload,
  parseNoticePayload,
  parsePongPayload,
  parseReadyPayload,
  parseSystemErrorPayload,
  SYSTEM_SUBTYPE,
  wsClient,
} from '@/service/ws'
import { i18n } from '@/modules/i18n'
import { $t, local } from '@/utils'

/** 系统通知保留上限，避免长时间在线无限增长 */
const MAX_NOTICES = 50

/** 会话列表项 */
export interface RealtimeConversation {
  id: string
  title: string
  /** 标题仍为后端初始占位值：按界面语言展示默认标题 */
  titlePending?: boolean
  lastMessageAt: number
}

/** 助手回复中的一次工具调用：调用事件建条目，结果事件回填 */
export interface RealtimeChatToolStep {
  /** 工具调用 id；缺省时回退为工具名 */
  id: string
  name: string
  /** 模型生成的入参 JSON */
  arguments?: unknown
  /** 工具执行结果（服务端已按字节上限截断） */
  result?: string
  status: 'calling' | 'done'
}

/** 知识库引用：字段与 chat.done.citations 一致，可回链到管理页 */
export interface RealtimeCitation {
  spaceId?: string
  folderId?: string
  docId?: string
  chunkId?: string
  title: string
  path?: string
  snippet?: string
  seq?: number
  score?: number
}

export interface RealtimeChatMessage {
  /** 上行消息请求 id（助手消息与 requestId 一致），用于关联 delta / done / error */
  id: string
  role: 'user' | 'assistant'
  content: string
  status: 'pending' | 'streaming' | 'done' | 'error'
  error?: Ws.ChatErrorPayload | Ws.ErrorPayload
  ts: number
  /** 消息附件：用户消息为上传后的展示快照，历史消息由服务端下发 */
  attachments?: Ws.ChatAttachment[]
  /** 推理过程（reasoning 增量累积，历史消息不持久化） */
  reasoning?: string
  /** 工具调用轨迹，按事件到达顺序 */
  toolSteps?: RealtimeChatToolStep[]
  /** 模型用量，来自 chat.done */
  usage?: Ws.ChatUsage
  /** 停止原因，来自 chat.done.status */
  stopStatus?: string
  /** 知识库引用；后端 chat.done 支持后下发 */
  citations?: RealtimeCitation[]
}

interface RealtimeState {
  /** 连接状态（由 WsClient 推送） */
  status: Ws.Status
  /** 连接就绪信息 */
  ready: Ws.ReadyPayload | null
  /** 时钟偏移（服务端时间 - 客户端时间），来自心跳应答 */
  clockOffsetMs: number | null
  /** 系统通知（system.notice） */
  notices: Ws.Envelope<Ws.NoticePayload>[]
  /** 最近一条系统错误（system.error） */
  lastError: Ws.ErrorPayload | null
  /** 未识别消息计数：用于观察新旧端协议差异，不打断连接 */
  unhandledCount: number
  /** 多会话聊天：会话列表、当前会话与消息 */
  chat: {
    conversations: RealtimeConversation[]
    /** 当前会话 id；null 表示尚未落库的新会话草稿 */
    activeId: string | null
    messages: RealtimeChatMessage[]
    busy: boolean
    /** 是否已完成首次会话列表加载：避免重连时覆盖用户正在编辑的新会话 */
    initialized: boolean
    /** 最近一次会话级错误（列表 / 打开 / 发送失败） */
    lastError: Ws.ChatErrorPayload | null
  }
}

/** 通道事件只绑定一次：多个页面复用同一 Pinia 实例 */
let bound = false

export const useRealtimeStore = defineStore('realtime-store', {
  state: (): RealtimeState => ({
    status: wsClient.currentStatus,
    ready: null,
    clockOffsetMs: null,
    notices: [],
    lastError: null,
    unhandledCount: 0,
    chat: {
      conversations: [],
      activeId: null,
      messages: [],
      busy: false,
      initialized: false,
      lastError: null,
    },
  }),
  getters: {
    /** 通道已就绪 */
    isConnected: state => state.status === 'open',
    /** 可以发送聊天消息 */
    canChat: state => state.status === 'open' && !state.chat.busy,
  },
  actions: {
    /** 绑定通道事件并启动连接（幂等） */
    connect() {
      this.bind()
      wsClient.start()
    },

    /** 主动断开（登出 / 登录态失效） */
    disconnect() {
      wsClient.stop()
    },

    /** 清空实时状态，不触碰连接本身 */
    reset() {
      this.status = wsClient.currentStatus
      this.ready = null
      this.clockOffsetMs = null
      this.notices = []
      this.lastError = null
      this.unhandledCount = 0
      this.chat = {
        conversations: [],
        activeId: null,
        messages: [],
        busy: false,
        initialized: false,
        lastError: null,
      }
    },

    /** 请求会话列表；连接建立与重连后调用 */
    requestConversations() {
      wsClient.send(MESSAGE_TYPE.CHAT, CHAT_SUBTYPE.CONVERSATION_LIST)
    },

    /** 新建会话：清空当前视图，首条消息由服务端创建会话并下发 id */
    newConversation() {
      if (this.chat.busy)
        return false
      this.chat.activeId = null
      this.chat.messages = []
      this.chat.lastError = null
      return true
    },

    /** 打开会话并拉取历史；回复进行中不允许切换，避免增量落到错误会话 */
    openConversation(id: string) {
      if (this.chat.busy)
        return false
      if (this.chat.activeId === id && this.chat.messages.length)
        return true
      this.chat.activeId = id
      this.chat.messages = []
      this.chat.lastError = null
      this.requestHistory(id)
      return true
    },

    requestHistory(id: string) {
      wsClient.send(MESSAGE_TYPE.CHAT, CHAT_SUBTYPE.CONVERSATION_OPEN, { conversationId: id })
    },

    /** 删除会话：由服务端校验归属并回执，成功后从列表移除 */
    deleteConversation(id: string) {
      if (this.chat.busy)
        return false
      this.chat.lastError = null
      wsClient.send(MESSAGE_TYPE.CHAT, CHAT_SUBTYPE.CONVERSATION_DELETE, { conversationId: id })
      return true
    },

    /**
     * 发送聊天消息：用户消息与助手占位同时入列，
     * 后续 chat.delta / done / error 按 `requestId` 回填助手消息。
     */
    sendChat(content: string, attachments: Ws.ChatAttachment[] = []) {
      const text = content.trim()
      if ((!text && !attachments.length) || !local.get('accessToken'))
        return null

      this.connect()
      this.chat.lastError = null
      const conversationId = this.chat.activeId ?? undefined
      // 上行只带文件 id 与展示路径，名称 / 类型 / 大小由服务端按文件记录补全
      const refs = attachments.map(item => ({
        fileId: item.fileId,
        ...(item.path ? { path: item.path } : {}),
      }))
      const requestId = wsClient.sendChatMessage(text, {
        conversationId,
        attachments: refs,
        // 界面语言随消息上行：后端据此约束模型回答语言
        locale: String(i18n.global.locale.value),
      })
      const now = Date.now()
      this.chat.messages.push({
        id: `${requestId}-user`,
        role: 'user',
        content: text,
        status: 'done',
        ts: now,
        ...(attachments.length ? { attachments } : {}),
      })
      this.chat.messages.push({
        id: requestId,
        role: 'assistant',
        content: '',
        status: 'pending',
        ts: now,
      })
      this.chat.busy = true
      return requestId
    },

    /** 刷新当前消息附件的签名链接：窗口重新聚焦时调用，链接过期不重拉整个历史 */
    async refreshAttachmentLinks() {
      const ids = new Set<string>()
      for (const message of this.chat.messages) {
        for (const file of message.attachments ?? [])
          ids.add(file.fileId)
      }
      if (!ids.size)
        return
      try {
        const res = await fetchAttachmentLinks([...ids])
        if (!res.isSuccess || !res.data)
          return
        const urls = new Map(res.data.files.map(item => [item.fileId, item.url]))
        for (const message of this.chat.messages) {
          for (const file of message.attachments ?? []) {
            const url = urls.get(file.fileId)
            if (url)
              file.fileUrl = url
          }
        }
      }
      catch {
        // 链接刷新失败不打断聊天：保留旧链接，下次聚焦再试
      }
    },

    /** 取消当前待回复的聊天请求 */
    cancelChat() {
      const target = this.currentAssistant()
      if (!target)
        return false

      wsClient.send(
        MESSAGE_TYPE.CHAT,
        CHAT_SUBTYPE.CANCEL,
        { conversationId: this.chat.activeId },
        target.id,
      )
      target.status = 'error'
      target.error = { code: 'cancelled', message: '已取消' }
      this.chat.busy = false
      return true
    },

    /** 绑定连接状态与全部消息；只执行一次 */
    bind() {
      if (bound)
        return
      bound = true
      this.status = wsClient.currentStatus
      if (this.status === 'open')
        this.requestConversations()
      wsClient.onStatusChange((status) => {
        this.status = status
        if (status === 'open') {
          if (this.chat.lastError?.code === 'too_many_connections')
            this.chat.lastError = null
          // 重连后刷新会话列表与当前会话历史，避免错过离线期间的模型回复
          this.requestConversations()
        }
        // 连接数超限：服务端以 4409 关闭，明确提示原因，等待其它页面释放后自动重试
        if (status === 'closed' && wsClient.lastCloseCode === 4409) {
          this.chat.lastError = {
            code: 'too_many_connections',
            message: '连接数超过上限，请关闭其他已登录页面，连接将自动恢复',
          }
        }
        // 连接最终关闭时，仍在等待回复的消息不会再有结果，统一标记失败
        if (status === 'closed' && this.chat.busy) {
          const target = this.currentAssistant()
          if (target) {
            target.status = 'error'
            target.error = { code: 'connection_closed', message: '实时连接已断开' }
          }
          this.chat.busy = false
        }
      })
      wsClient.onAny((message) => {
        this.route(message)
      })
    },

    /** 消息分类型入口：一级分类 → 二级子分类 → 未知兜底 */
    route(message: Ws.Envelope) {
      switch (message.type) {
        case MESSAGE_TYPE.SYSTEM:
          this.routeSystem(message)
          return
        case MESSAGE_TYPE.CHAT:
          this.routeChat(message)
          return
        default:
          this.unhandled(message)
      }
    },

    /** 系统消息：ready / pong / notice / error */
    routeSystem(message: Ws.Envelope) {
      switch (message.subtype) {
        case SYSTEM_SUBTYPE.READY: {
          const payload = parseReadyPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          this.ready = payload
          return
        }
        case SYSTEM_SUBTYPE.PONG: {
          const payload = parsePongPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          this.clockOffsetMs = typeof payload.clientTime === 'number'
            ? payload.serverTime - payload.clientTime
            : this.clockOffsetMs
          return
        }
        case SYSTEM_SUBTYPE.NOTICE: {
          this.notices.push({ ...message, data: parseNoticePayload(message) })
          if (this.notices.length > MAX_NOTICES)
            this.notices.splice(0, this.notices.length - MAX_NOTICES)
          return
        }
        case SYSTEM_SUBTYPE.ERROR: {
          const payload = parseSystemErrorPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          this.lastError = payload
          return
        }
        case SYSTEM_SUBTYPE.KICK: {
          const payload = parseKickPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          // 令牌版本已被提升：停止重连、提示原因并清理登录态
          wsClient.stop()
          window.$message.warning(
            payload.operatorName
              ? $t('online.kickedByAdmin', { operator: payload.operatorName })
              : $t('online.kicked'),
          )
          void import('@/store/auth').then(({ useAuthStore }) => {
            useAuthStore().logout(false)
          })
          return
        }
        default:
          this.unhandled(message)
      }
    },

    /** 聊天消息：会话列表 / 历史 / 开始 / 增量 / 完成 / 标题 / 错误 */
    routeChat(message: Ws.Envelope) {
      switch (message.subtype) {
        case CHAT_SUBTYPE.CONVERSATIONS: {
          const payload = parseChatConversationsPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          this.applyConversations(payload.conversations)
          return
        }
        case CHAT_SUBTYPE.DELETED: {
          const payload = parseChatConversationDeletedPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          this.removeConversation(payload.conversationId)
          return
        }
        case CHAT_SUBTYPE.HISTORY: {
          const payload = parseChatHistoryPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          // 只接受当前会话的历史，忽略快速切换时迟到的旧响应
          if (payload.conversation.id !== this.chat.activeId)
            return
          this.mergeConversation(payload.conversation)
          this.chat.messages = payload.messages
            .filter(item => item.role === 'user' || item.role === 'assistant')
            .map(item => ({
              id: item.id,
              role: item.role as 'user' | 'assistant',
              content: item.content,
              status: 'done' as const,
              ts: item.createdAt,
              ...(item.attachments.length ? { attachments: item.attachments } : {}),
            }))
          this.chat.lastError = null
          return
        }
        case CHAT_SUBTYPE.STARTED: {
          const payload = parseChatStartedPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          this.mergeConversation(payload.conversation)
          if (!this.chat.activeId)
            this.chat.activeId = payload.conversation.id
          this.chat.lastError = null
          return
        }
        case CHAT_SUBTYPE.DELTA: {
          const payload = parseChatDeltaPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          if (!this.chat.activeId && payload.conversationId)
            this.chat.activeId = payload.conversationId
          const target = this.resolveAssistant(message.requestId)
          // 正文、推理与工具事件分开累积：正文进气泡，推理进折叠区，工具进轨迹列表
          switch (payload.kind) {
            case 'reasoning':
              target.reasoning = (target.reasoning ?? '') + (payload.content ?? '')
              break
            case 'tool_call':
              this.upsertToolStep(target, payload)
              break
            case 'tool_result':
              this.applyToolResult(target, payload)
              break
            default:
              target.content += payload.content ?? ''
          }
          target.status = 'streaming'
          this.chat.busy = true
          return
        }
        case CHAT_SUBTYPE.DONE: {
          const payload = parseChatDonePayload(message)
          const target = this.resolveAssistant(message.requestId)
          // 取消由 runner 协作式收尾：done 会带回 cancelled，保持取消态而不是正常完成
          if (payload.status === 'cancelled') {
            target.status = 'error'
            if (!target.error)
              target.error = { code: 'cancelled', message: '已取消' }
          }
          else {
            target.status = 'done'
          }
          if (payload.usage)
            target.usage = payload.usage
          // 引用只在有命中时写入；空数组保持 undefined，界面不渲染来源区
          if (payload.citations?.length)
            target.citations = payload.citations
          if (payload.status)
            target.stopStatus = payload.status
          if (!this.chat.activeId && payload.conversationId)
            this.chat.activeId = payload.conversationId
          this.touchConversation(payload.conversationId)
          this.chat.busy = false
          return
        }
        case CHAT_SUBTYPE.TITLE: {
          const payload = parseChatConversationTitlePayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          const conversation = this.chat.conversations.find(item => item.id === payload.conversationId)
          if (conversation) {
            conversation.title = payload.title
            conversation.titlePending = false
          }
          return
        }
        case CHAT_SUBTYPE.ERROR: {
          const payload = parseChatErrorPayload(message)
          const target = this.findAssistant(message.requestId)
          if (target) {
            target.status = 'error'
            target.error = payload ?? { code: 'chat_error', message: '聊天失败' }
          }
          else {
            // 会话列表 / 打开等无占位消息的失败：保留错误供界面展示
            this.chat.lastError = payload ?? { code: 'chat_error', message: '聊天失败' }
          }
          this.chat.busy = false
          return
        }
        default:
          this.unhandled(message)
      }
    },

    /** 应用会话列表：首次加载自动打开最近会话，重连时刷新当前会话历史 */
    applyConversations(conversations: RealtimeConversation[]) {
      this.chat.conversations = conversations
      const firstLoad = !this.chat.initialized
      this.chat.initialized = true
      if (this.chat.busy)
        return
      if (this.chat.activeId) {
        if (conversations.some(item => item.id === this.chat.activeId))
          this.requestHistory(this.chat.activeId)
        else
          this.newConversation()
        return
      }
      if (firstLoad && !this.chat.messages.length && conversations.length)
        this.openConversation(conversations[0].id)
    },

    /** 会话删除成功：移出列表；当前会话被删时清空视图并切到下一个会话 */
    removeConversation(id: string) {
      this.chat.conversations = this.chat.conversations.filter(item => item.id !== id)
      if (this.chat.activeId !== id)
        return
      this.chat.activeId = null
      this.chat.messages = []
      this.chat.lastError = null
      const next = this.chat.conversations[0]
      if (next)
        this.openConversation(next.id)
    },

    /**
     * 合并会话摘要：已存在时只刷新最后消息时间，标题仅由
     * `chat.conversation.title` 更新，避免迟到的 started / history 把新标题回退。
     */
    mergeConversation(conversation: RealtimeConversation) {
      const existing = this.chat.conversations.find(item => item.id === conversation.id)
      if (existing)
        existing.lastMessageAt = conversation.lastMessageAt
      else
        this.chat.conversations.push(conversation)
      this.sortConversations()
    },

    sortConversations() {
      this.chat.conversations.sort((a, b) => b.lastMessageAt - a.lastMessageAt)
    },

    /** 收到回复完成时把会话顶到列表最前 */
    touchConversation(conversationId?: string) {
      if (!conversationId)
        return
      const conversation = this.chat.conversations.find(item => item.id === conversationId)
      if (!conversation)
        return
      conversation.lastMessageAt = Date.now()
      this.sortConversations()
    },

    /** 记录工具调用：同一 toolCallId 只保留一个条目，重复事件仅补全字段 */
    upsertToolStep(target: RealtimeChatMessage, payload: Ws.ChatDeltaPayload) {
      const id = payload.toolCallId || payload.name || `tool-${target.id}-${target.toolSteps?.length ?? 0}`
      const steps = target.toolSteps ?? (target.toolSteps = [])
      const existing = steps.find(item => item.id === id)
      if (existing) {
        if (payload.name)
          existing.name = payload.name
        if (payload.arguments !== undefined)
          existing.arguments = payload.arguments
        return
      }
      steps.push({
        id,
        name: payload.name || id,
        arguments: payload.arguments,
        status: 'calling',
      })
    },

    /** 回填工具结果：缺失调用事件时补一条已完成条目，避免结果丢失 */
    applyToolResult(target: RealtimeChatMessage, payload: Ws.ChatDeltaPayload) {
      const steps = target.toolSteps ?? (target.toolSteps = [])
      const step = payload.toolCallId
        ? steps.find(item => item.id === payload.toolCallId)
        : undefined
      if (step) {
        if (payload.name)
          step.name = payload.name
        step.result = payload.content ?? ''
        step.status = 'done'
        return
      }
      steps.push({
        id: payload.toolCallId || payload.name || `tool-${target.id}-${steps.length}`,
        name: payload.name || 'tool',
        result: payload.content ?? '',
        status: 'done',
      })
    },

    /** 按 requestId 找助手消息；缺失返回 undefined */
    findAssistant(requestId?: string) {
      return requestId
        ? this.chat.messages.find(item => item.role === 'assistant' && item.id === requestId)
        : undefined
    },

    /** 按 requestId 找助手占位；缺失时回退到最近一条待回复消息，必要时补建 */
    resolveAssistant(requestId?: string) {
      const byRequest = this.findAssistant(requestId)
      if (byRequest)
        return byRequest

      const pending = this.currentAssistant()
      if (pending)
        return pending

      const created: RealtimeChatMessage = {
        id: requestId ?? `assistant-${Date.now()}`,
        role: 'assistant',
        content: '',
        status: 'pending',
        ts: Date.now(),
      }
      this.chat.messages.push(created)
      return created
    },

    currentAssistant() {
      return [...this.chat.messages]
        .reverse()
        .find(item => item.role === 'assistant' && (item.status === 'pending' || item.status === 'streaming'))
    },

    unhandled(message: Ws.Envelope) {
      this.unhandledCount += 1
      console.warn('[ws] 未识别的实时消息', message.type, message.subtype)
    },
  },
})
