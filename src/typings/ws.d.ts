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

  /** 强制下线负载（system.kick）：服务端下发后关闭连接 */
  interface KickPayload {
    /** 下线原因 */
    reason: string
    /** 操作人 id（雪花 id，字符串传输） */
    operatorId?: string
    /** 操作人账号 */
    operatorName?: string
    /** 强制下线时间（毫秒时间戳） */
    kickedAt: number
  }

  /** 会话摘要：列表、开始与历史共用 */
  interface ChatConversation {
    id: string
    title: string
    /** 标题仍为后端初始占位值：按界面语言展示本地化默认标题 */
    titlePending?: boolean
    /** 最后消息时间（毫秒时间戳） */
    lastMessageAt: number
  }

  /** 上行附件引用：只传文件 id 与可选展示路径 */
  interface ChatAttachmentRef {
    fileId: string
    /** 文件夹内相对路径，仅用于展示 */
    path?: string
  }

  /** 附件展示快照：fileUrl 由服务端按调用者范围补齐，null 表示不可用 */
  interface ChatAttachment {
    fileId: string
    name: string
    mime?: string | null
    size: number
    path?: string | null
    batchId?: string | null
    fileUrl?: string | null
  }

  /** 聊天上行负载 */
  interface ChatMessagePayload {
    conversationId?: string
    content: string
    /** 本条消息携带的附件 */
    attachments?: ChatAttachmentRef[]
    /** 调用者界面语言（BCP 47），用于约束模型回答语言 */
    locale?: string
  }

  /** 模型用量：输入 / 输出 / 合计 token */
  interface ChatUsage {
    input: number
    output: number
    total: number
  }

  /** 聊天增量负载 */
  interface ChatDeltaPayload {
    conversationId?: string
    /** 增量类别：正文 / 推理 / 工具调用 / 工具结果 */
    kind: 'content' | 'reasoning' | 'tool_call' | 'tool_result'
    /** 文本内容：正文、推理与工具结果共用 */
    content?: string
    /** 工具名，仅工具事件携带 */
    name?: string
    /** 工具调用 id，仅工具事件携带 */
    toolCallId?: string
    /** 工具入参 JSON，仅 tool_call 携带 */
    arguments?: unknown
  }

  /** 一次知识库检索命中：字段与后端 kb.search / kb.ask 的 hits 一致 */
  interface ChatCitation {
    spaceId?: string
    folderId?: string
    docId?: string
    chunkId?: string
    title: string
    path?: string
    snippet?: string
    seq?: number
    /** 关键词匹配得分（分，不是百分比） */
    score?: number
  }

  /** 聊天完成负载 */
  interface ChatDonePayload {
    conversationId?: string
    /** 运行 id：后续取消 / 排障使用 */
    runId?: string
    /** 停止原因：completed / cancelled / max_steps 等 */
    status?: string
    finishReason?: string
    /** 模型用量：旧服务端可能缺省 */
    usage?: ChatUsage
    /** 本轮回复引用的知识库片段；无引用时为空数组或省略 */
    citations?: ChatCitation[]
  }

  /** 回复开始负载：新会话在此拿到 id 与初始标题 */
  interface ChatStartedPayload {
    conversation: ChatConversation
  }

  /** 会话列表负载 */
  interface ChatConversationsPayload {
    conversations: ChatConversation[]
  }

  /** 历史消息 */
  interface ChatHistoryMessage {
    id: string
    role: string
    content: string
    /** 毫秒时间戳 */
    createdAt: number
    /** 消息附件；旧服务端可能缺省 */
    attachments: ChatAttachment[]
  }

  /** 会话历史负载 */
  interface ChatHistoryPayload {
    conversation: ChatConversation
    messages: ChatHistoryMessage[]
  }

  /** 会话标题更新负载 */
  interface ChatConversationTitlePayload {
    conversationId: string
    title: string
  }

  /** 会话删除完成负载 */
  interface ChatConversationDeletedPayload {
    conversationId: string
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
    'system.kick': KickPayload
    'chat.delta': ChatDeltaPayload
    'chat.done': ChatDonePayload
    'chat.error': ChatErrorPayload
    'chat.started': ChatStartedPayload
    'chat.conversations': ChatConversationsPayload
    'chat.history': ChatHistoryPayload
    'chat.conversation.title': ChatConversationTitlePayload
    'chat.conversation.deleted': ChatConversationDeletedPayload
  }

  /** 一次性连接票据 */
  interface Ticket {
    ticket: string
    expiresAt: number
  }

  type Handler<T = unknown> = (message: Envelope<T>) => void
  type StatusHandler = (status: Status) => void
}
