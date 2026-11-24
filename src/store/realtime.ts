import {
  CHAT_SUBTYPE,
  MESSAGE_TYPE,
  parseChatDeltaPayload,
  parseChatDonePayload,
  parseChatErrorPayload,
  parseNoticePayload,
  parsePongPayload,
  parseReadyPayload,
  parseSystemErrorPayload,
  SYSTEM_SUBTYPE,
  wsClient,
} from '@/service/ws'
import { local } from '@/utils'

/** 系统通知保留上限，避免长时间在线无限增长 */
const MAX_NOTICES = 50

export interface RealtimeChatMessage {
  /** 上行消息请求 id（助手消息与requestId一致），用于关联 delta / done / error */
  id: string
  role: 'user' | 'assistant'
  content: string
  status: 'pending' | 'streaming' | 'done' | 'error'
  sessionId?: string
  error?: Ws.ChatErrorPayload | Ws.ErrorPayload
  ts: number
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
  /** 聊天会话（当前单会话，后续大模型对话接入时扩展为多会话） */
  chat: {
    sessionId: string | null
    busy: boolean
    messages: RealtimeChatMessage[]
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
      sessionId: null,
      busy: false,
      messages: [],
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
      this.chat = { sessionId: null, busy: false, messages: [] }
    },

    /**
     * 发送聊天消息：用户消息与助手占位同时入列，
     * 后续 chat.delta / done / error 按 `requestId` 回填助手消息。
     */
    sendChat(content: string, options: { sessionId?: string } = {}) {
      const text = content.trim()
      if (!text || !local.get('accessToken'))
        return null

      this.connect()
      const sessionId = options.sessionId ?? this.chat.sessionId ?? undefined
      if (sessionId)
        this.chat.sessionId = sessionId

      const requestId = wsClient.sendChatMessage(text, { sessionId })
      const now = Date.now()
      this.chat.messages.push({
        id: `${requestId}-user`,
        role: 'user',
        content: text,
        status: 'done',
        sessionId,
        ts: now,
      })
      this.chat.messages.push({
        id: requestId,
        role: 'assistant',
        content: '',
        status: 'pending',
        sessionId,
        ts: now,
      })
      this.chat.busy = true
      return requestId
    },

    /** 取消当前待回复的聊天请求 */
    cancelChat() {
      const target = this.currentAssistant()
      if (!target)
        return false

      wsClient.send(
        MESSAGE_TYPE.CHAT,
        CHAT_SUBTYPE.CANCEL,
        { sessionId: this.chat.sessionId },
        target.id,
      )
      target.status = 'error'
      target.error = { code: 'cancelled', message: '已取消' }
      this.chat.busy = false
      return true
    },

    clearChat() {
      this.chat = { sessionId: null, busy: false, messages: [] }
    },

    /** 绑定连接状态与全部消息；只执行一次 */
    bind() {
      if (bound)
        return
      bound = true
      this.status = wsClient.currentStatus
      wsClient.onStatusChange((status) => {
        this.status = status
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
        default:
          this.unhandled(message)
      }
    },

    /** 聊天消息：delta 追加、done 收尾、error 标记失败 */
    routeChat(message: Ws.Envelope) {
      switch (message.subtype) {
        case CHAT_SUBTYPE.DELTA: {
          const payload = parseChatDeltaPayload(message)
          if (!payload) {
            this.unhandled(message)
            return
          }
          const target = this.resolveAssistant(message.requestId, payload.sessionId)
          target.content += payload.content
          target.status = 'streaming'
          if (payload.sessionId)
            this.chat.sessionId = payload.sessionId
          this.chat.busy = true
          return
        }
        case CHAT_SUBTYPE.DONE: {
          const payload = parseChatDonePayload(message)
          const target = this.resolveAssistant(message.requestId, payload.sessionId)
          target.status = 'done'
          if (payload.sessionId)
            this.chat.sessionId = payload.sessionId
          this.chat.busy = false
          return
        }
        case CHAT_SUBTYPE.ERROR: {
          const payload = parseChatErrorPayload(message)
          const target = this.resolveAssistant(message.requestId)
          target.status = 'error'
          target.error = payload ?? { code: 'chat_error', message: '聊天失败' }
          this.chat.busy = false
          return
        }
        default:
          this.unhandled(message)
      }
    },

    /** 按 requestId 找助手占位；缺失时回退到最近一条待回复消息，必要时补建 */
    resolveAssistant(requestId?: string, sessionId?: string) {
      const byRequest = requestId
        ? this.chat.messages.find(item => item.role === 'assistant' && item.id === requestId)
        : undefined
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
        sessionId,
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
