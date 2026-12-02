import { fetchWsTicket } from '@/service/api/ws'
import { local } from '@/utils'
import {
  CHAT_SUBTYPE,
  createEnvelope,
  MESSAGE_TYPE,
  normalizeEnvelope,
  SUBPROTOCOL,
  SYSTEM_SUBTYPE,
  TICKET_PROTOCOL_PREFIX,
} from './protocol'

export interface WsClientOptions {
  /** 与 REST 同源的 API 地址（含 /api/v1） */
  basePath: string
  /** 重连退避基数（毫秒） */
  reconnectBaseMs?: number
  /** 重连退避上限（毫秒） */
  reconnectMaxMs?: number
  /** 静默判定倍数：超过「心跳间隔 × 该倍数」未收到任何消息即重连 */
  idleFactor?: number
  /** 未连接时的上行排队上限，超出丢弃最旧一条 */
  maxQueue?: number
}

/**
 * 归一化实时通道客户端。
 *
 * - 认证：每次建连先用登录态换取一次性票据，经子协议头传递，不落 URL；
 * - 可靠性：指数退避 + 抖动重连，心跳与静默检测，断线期间上行消息有界排队；
 * - 扩展性：按 `subtype` 订阅、`onAny` 兜底，未知消息只告警不影响连接。
 */
export class WsClient {
  private readonly basePath: string
  private readonly reconnectBaseMs: number
  private readonly reconnectMaxMs: number
  private readonly idleFactor: number
  private readonly maxQueue: number

  private socket: WebSocket | null = null
  private status: Ws.Status = 'idle'
  private manualStop = true
  private readyPayload: Ws.ReadyPayload | null = null
  private lastMessageAt = 0
  private reconnectAttempt = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private limitRetryTimer: ReturnType<typeof setTimeout> | null = null
  private limitRetryHandler: (() => void) | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private queue: Ws.Envelope[] = []
  /** 最近一次连接关闭码：供 UI 区分连接数超限等终止原因 */
  private closeCode: number | null = null

  private readonly handlers = new Map<string, Set<Ws.Handler>>()
  private readonly anyHandlers = new Set<Ws.Handler>()
  private readonly statusHandlers = new Set<Ws.StatusHandler>()

  constructor(options: WsClientOptions) {
    this.basePath = options.basePath
    this.reconnectBaseMs = options.reconnectBaseMs ?? 1000
    this.reconnectMaxMs = options.reconnectMaxMs ?? 30_000
    this.idleFactor = options.idleFactor ?? 2.5
    this.maxQueue = options.maxQueue ?? 20
  }

  get currentStatus() {
    return this.status
  }

  get ready() {
    return this.readyPayload
  }

  /** 最近一次连接关闭码；null 表示尚未关闭或已成功连上 */
  get lastCloseCode() {
    return this.closeCode
  }

  /** 幂等启动：已连接、正在连接或等待重连时直接返回 */
  start() {
    if (!this.hasToken())
      return
    this.manualStop = false
    if (this.socket || this.reconnectTimer || this.status === 'connecting' || this.status === 'reconnecting')
      return
    void this.connect()
  }

  /** 主动停止（登出 / 登录态失效）：清空队列且不再自动重连 */
  stop() {
    this.manualStop = true
    this.clearReconnectTimer()
    this.clearLimitRetry()
    this.stopHeartbeat()
    this.queue = []
    this.readyPayload = null
    this.reconnectAttempt = 0

    const socket = this.socket
    this.socket = null
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING))
      socket.close(1000, 'client stop')
    this.setStatus('closed')
  }

  /** 统一上行入口；未连接时进入有界队列，连接建立后按序补发 */
  send(type: Ws.Category, subtype: string, data: unknown = {}, requestId?: string) {
    const envelope = createEnvelope(type, subtype, data, requestId)
    this.write(envelope)
    return envelope.id
  }

  /** 聊天消息上行：返回的消息 id 可直接用于关联后续 delta / done */
  sendChatMessage(
    content: string,
    options: { conversationId?: string, requestId?: string, attachments?: Ws.ChatAttachmentRef[], locale?: string } = {},
  ) {
    const payload: Ws.ChatMessagePayload = {
      content,
      ...(options.conversationId ? { conversationId: options.conversationId } : {}),
      ...(options.attachments?.length ? { attachments: options.attachments } : {}),
      ...(options.locale ? { locale: options.locale } : {}),
    }
    return this.send(
      MESSAGE_TYPE.CHAT,
      CHAT_SUBTYPE.MESSAGE,
      payload,
      options.requestId,
    )
  }

  /** 按二级子分类订阅；返回取消函数 */
  on(subtype: string, handler: Ws.Handler) {
    const handlers = this.handlers.get(subtype) ?? new Set<Ws.Handler>()
    handlers.add(handler)
    this.handlers.set(subtype, handlers)
    return () => handlers.delete(handler)
  }

  /** 订阅全部消息：未知分类 / 子分类的兜底入口 */
  onAny(handler: Ws.Handler) {
    this.anyHandlers.add(handler)
    return () => this.anyHandlers.delete(handler)
  }

  onStatusChange(handler: Ws.StatusHandler) {
    this.statusHandlers.add(handler)
    return () => this.statusHandlers.delete(handler)
  }

  private hasToken() {
    return Boolean(local.get('accessToken'))
  }

  private async connect() {
    this.clearLimitRetry()
    this.setStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting')

    let ticket: Ws.Ticket | null = null
    try {
      const result = await fetchWsTicket()
      if (result.isSuccess && result.data?.ticket) {
        ticket = result.data
      }
      else if (Number(result.code) === 404) {
        // 服务端未启用实时通信：停止重试，避免无意义轮询
        this.stop()
        return
      }
    }
    catch (error) {
      console.warn('[ws] 获取连接票据失败', error)
    }

    if (this.manualStop)
      return
    if (!this.hasToken()) {
      this.stop()
      return
    }
    if (!ticket) {
      this.scheduleReconnect()
      return
    }
    if (this.socket)
      return

    let socket: WebSocket
    try {
      socket = new WebSocket(
        this.resolveUrl(),
        [SUBPROTOCOL, `${TICKET_PROTOCOL_PREFIX}${ticket.ticket}`],
      )
    }
    catch (error) {
      console.warn('[ws] 创建连接失败', error)
      this.scheduleReconnect()
      return
    }

    this.socket = socket
    socket.onopen = () => this.handleOpen()
    socket.onmessage = event => this.handleMessage(event.data)
    socket.onclose = event => this.handleClose(event.code)
    // onerror 之后浏览器必定触发 onclose，统一由 onclose 处理重连
  }

  private handleOpen() {
    this.reconnectAttempt = 0
    this.closeCode = null
    this.clearLimitRetry()
    this.lastMessageAt = Date.now()
    this.setStatus('open')
    this.flushQueue()
    // ready 会携带服务端心跳间隔；到达前先按默认间隔兜底监测静默
    this.startHeartbeat(this.readyPayload?.heartbeatIntervalSeconds ?? 25)
  }

  private handleMessage(raw: unknown) {
    if (typeof raw !== 'string') {
      console.warn('[ws] 忽略非文本消息')
      return
    }

    let payload: unknown
    try {
      payload = JSON.parse(raw)
    }
    catch {
      console.warn('[ws] 忽略无法解析的消息')
      return
    }

    const message = normalizeEnvelope(payload)
    if (!message) {
      console.warn('[ws] 忽略结构不合法的消息', payload)
      return
    }
    this.lastMessageAt = Date.now()

    if (message.subtype === SYSTEM_SUBTYPE.READY) {
      this.readyPayload = message.data as Ws.ReadyPayload
      this.startHeartbeat(this.readyPayload.heartbeatIntervalSeconds || 25)
    }
    if (message.subtype === SYSTEM_SUBTYPE.ERROR) {
      const error = message.data as Ws.ErrorPayload
      console.warn(`[ws] 系统错误 ${error?.code ?? ''}: ${error?.message ?? ''}`)
    }

    this.dispatch(message)
  }

  private dispatch(message: Ws.Envelope) {
    const handlers = this.handlers.get(message.subtype)
    handlers?.forEach(handler => safeInvoke(handler, message))
    this.anyHandlers.forEach(handler => safeInvoke(handler, message))
  }

  private handleClose(code: number) {
    this.stopHeartbeat()
    this.socket = null
    this.readyPayload = null
    this.closeCode = code

    if (this.manualStop || !this.hasToken()) {
      this.setStatus('closed')
      return
    }
    if (code === 4409) {
      // 单用户连接数超限：保持未连接状态，等其它页面释放后再重试
      console.warn('[ws] 连接数超过上限，等待其它页面释放连接')
      this.setStatus('closed')
      this.scheduleLimitRetry()
      return
    }
    if (code === 4403) {
      // 被管理员强制下线：令牌版本已提升，不再重连，登录态由 system.kick 或下次 401 兜底
      console.warn('[ws] 已被强制下线，停止自动重连')
      this.setStatus('closed')
      return
    }
    if (code === 4401)
      console.warn('[ws] 登录状态已失效，将重新获取连接票据')
    this.scheduleReconnect()
  }

  private startHeartbeat(intervalSeconds: number) {
    this.stopHeartbeat()
    const interval = Math.max(5, intervalSeconds) * 1000
    this.heartbeatTimer = setInterval(() => {
      if (Date.now() - this.lastMessageAt > interval * this.idleFactor) {
        console.warn('[ws] 心跳超时，主动重连')
        this.socket?.close(4000, 'heartbeat timeout')
        return
      }
      this.send(MESSAGE_TYPE.SYSTEM, SYSTEM_SUBTYPE.PING, { clientTime: Date.now() })
    }, interval)
  }

  private scheduleReconnect() {
    if (this.manualStop || this.reconnectTimer)
      return
    this.setStatus('reconnecting')

    const attempt = this.reconnectAttempt++
    const base = Math.min(this.reconnectMaxMs, this.reconnectBaseMs * 2 ** attempt)
    // 半区间抖动：避免多标签页在同一时刻集中重连
    const delay = Math.round(base / 2 + Math.random() * base / 2)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (!this.manualStop)
        void this.connect()
    }, delay)
  }

  /**
   * 连接数超限后的恢复：保持「未连接」状态，等页面重新可见 / 聚焦或 30 秒后重试一次。
   * 不进入普通退避重连，避免在其它页面仍占用连接时反复取票。
   */
  private scheduleLimitRetry() {
    this.clearLimitRetry()
    const retry = () => {
      this.clearLimitRetry()
      if (this.manualStop || this.socket || !this.hasToken())
        return
      this.reconnectAttempt = 0
      void this.connect()
    }
    this.limitRetryHandler = retry
    window.addEventListener('focus', retry)
    document.addEventListener('visibilitychange', this.handleLimitVisibility)
    this.limitRetryTimer = setTimeout(retry, 30_000)
  }

  private readonly handleLimitVisibility = () => {
    if (document.visibilityState === 'visible')
      this.limitRetryHandler?.()
  }

  private clearLimitRetry() {
    if (this.limitRetryTimer) {
      clearTimeout(this.limitRetryTimer)
      this.limitRetryTimer = null
    }
    if (this.limitRetryHandler) {
      window.removeEventListener('focus', this.limitRetryHandler)
      document.removeEventListener('visibilitychange', this.handleLimitVisibility)
      this.limitRetryHandler = null
    }
  }

  private flushQueue() {
    if (!this.queue.length)
      return
    const pending = this.queue
    this.queue = []
    pending.forEach(envelope => this.write(envelope))
  }

  private write(envelope: Ws.Envelope) {
    const socket = this.socket
    if (socket?.readyState !== WebSocket.OPEN) {
      if (this.queue.length >= this.maxQueue)
        this.queue.shift()
      this.queue.push(envelope)
      return
    }
    try {
      socket.send(JSON.stringify(envelope))
    }
    catch (error) {
      console.warn('[ws] 消息发送失败', error)
    }
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  private setStatus(status: Ws.Status) {
    if (this.status === status)
      return
    this.status = status
    this.statusHandlers.forEach(handler => handler(status))
  }

  private resolveUrl() {
    const url = new URL(this.basePath, window.location.origin)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/ws`
    url.search = ''
    url.hash = ''
    return url.toString()
  }
}

function safeInvoke(handler: Ws.Handler, message: Ws.Envelope) {
  try {
    handler(message)
  }
  catch (error) {
    console.error('[ws] 消息处理失败', error)
  }
}
