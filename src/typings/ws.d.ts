/* WebSocket 实时通信协议类型（与后端 service/ws/protocol.rs 对齐） */

declare namespace Ws {
  /** 一级分类：新增业务域时同步扩展；客户端对未知分类只告警、不断开 */
  type Category = 'system' | 'chat'

  /** 统一消息信封：双向所有消息都使用该结构 */
  interface Envelope<T = unknown> {
    /** 消息 id：上行由客户端生成，下行由服务端生成 */
    id: string
    /** 一级分类 */
    type: Category
    /** 二级子分类：`{type}.{action}` */
    subtype: string
    /** 毫秒时间戳 */
    ts: number
    /** 关联的请求 id：响应 / 流式消息回填发起时的消息 id */
    requestId?: string
    /** 业务负载；未知子分类时保持原始 JSON */
    data: T
  }

  /** 连接状态 */
  type Status = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed'

  /** 连接就绪负载 */
  interface ReadyPayload {
    userId: string
    connectionId: string
    protocolVersion: string
    heartbeatIntervalSeconds: number
    serverTime: number
  }

  /** 心跳应答负载 */
  interface PongPayload {
    clientTime?: number
    serverTime: number
  }

  /** 系统错误负载：错误判定以 code 为准 */
  interface ErrorPayload {
    code: string
    message: string
  }

  /** 系统通知负载（system.notice）：字段与通知中心 Entity.Message 对齐，未识别字段原样保留 */
  interface NoticePayload {
    level?: 'info' | 'success' | 'warning' | 'error'
    /** 通知中心分组：0 通知 / 1 消息 / 2 待办 */
    type?: 0 | 1 | 2
    icon?: string
    tagTitle?: string
    tagType?: 'error' | 'info' | 'success' | 'warning'
    title?: string
    content?: string
    [key: string]: unknown
  }

  /** 聊天上行负载 */
  interface ChatMessagePayload {
    sessionId?: string
    content: string
  }

  /** 聊天增量负载 */
  interface ChatDeltaPayload {
    sessionId?: string
    content: string
  }

  /** 聊天完成负载 */
  interface ChatDonePayload {
    sessionId?: string
    finishReason?: string
  }

  /** 聊天错误负载 */
  interface ChatErrorPayload {
    code: string
    message: string
  }

  /** 已定义子分类到负载的映射：新增子分类时同步补齐 */
  interface PayloadMap {
    'system.ready': ReadyPayload
    'system.pong': PongPayload
    'system.notice': NoticePayload
    'system.error': ErrorPayload
    'chat.delta': ChatDeltaPayload
    'chat.done': ChatDonePayload
    'chat.error': ChatErrorPayload
  }

  /** 一次性连接票据 */
  interface Ticket {
    ticket: string
    expiresAt: number
  }

  type Handler<T = unknown> = (message: Envelope<T>) => void
  type StatusHandler = (status: Status) => void
}
