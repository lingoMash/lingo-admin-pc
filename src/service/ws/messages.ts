import { MESSAGE_TYPE } from './protocol'

/**
 * 消息分类型与负载归一化。
 *
 * 分类判定只依赖信封 `type`，子分类判定只依赖 `subtype`；
 * 新增一级分类 / 二级子分类时在此追加解析函数，未识别的消息由状态层统一兜底。
 */

/** 一级分类：系统消息 */
export function isSystemMessage(message: Ws.Envelope) {
  return message.type === MESSAGE_TYPE.SYSTEM
}

/** 一级分类：聊天消息 */
export function isChatMessage(message: Ws.Envelope) {
  return message.type === MESSAGE_TYPE.CHAT
}

/** 二级子分类匹配 */
export function isSubtype(message: Ws.Envelope, subtype: string) {
  return message.subtype === subtype
}

/** 归一化连接就绪负载；结构不合法返回 null */
export function parseReadyPayload(message: Ws.Envelope): Ws.ReadyPayload | null {
  const data = asRecord(message.data)
  if (!data)
    return null
  if (typeof data.connectionId !== 'string' || !data.connectionId)
    return null
  if (typeof data.protocolVersion !== 'string')
    return null
  if (typeof data.heartbeatIntervalSeconds !== 'number')
    return null

  return {
    userId: typeof data.userId === 'string' ? data.userId : '',
    connectionId: data.connectionId,
    protocolVersion: data.protocolVersion,
    heartbeatIntervalSeconds: data.heartbeatIntervalSeconds,
    serverTime: typeof data.serverTime === 'number' ? data.serverTime : message.ts,
  }
}

/** 归一化心跳应答负载 */
export function parsePongPayload(message: Ws.Envelope): Ws.PongPayload | null {
  const data = asRecord(message.data)
  if (!data)
    return null
  return {
    clientTime: typeof data.clientTime === 'number' ? data.clientTime : undefined,
    serverTime: typeof data.serverTime === 'number' ? data.serverTime : message.ts,
  }
}

/** 归一化系统错误负载 */
export function parseSystemErrorPayload(message: Ws.Envelope): Ws.ErrorPayload | null {
  const data = asRecord(message.data)
  if (!data || typeof data.code !== 'string')
    return null
  return {
    code: data.code,
    message: typeof data.message === 'string' ? data.message : '',
  }
}

/** 归一化强制下线负载 */
export function parseKickPayload(message: Ws.Envelope): Ws.KickPayload | null {
  const data = asRecord(message.data)
  if (!data || typeof data.reason !== 'string' || !data.reason)
    return null
  return {
    reason: data.reason,
    operatorId: typeof data.operatorId === 'string' ? data.operatorId : undefined,
    operatorName: typeof data.operatorName === 'string' ? data.operatorName : undefined,
    kickedAt: typeof data.kickedAt === 'number' ? data.kickedAt : message.ts,
  }
}

/** 归一化系统通知负载；通知字段保持宽松，未识别字段原样保留 */
export function parseNoticePayload(message: Ws.Envelope): Ws.NoticePayload {
  const data = asRecord(message.data)
  if (!data)
    return { title: '' }
  return {
    ...data,
    level: normalizeNoticeLevel(data.level),
    title: typeof data.title === 'string' ? data.title : '',
    content: typeof data.content === 'string' ? data.content : undefined,
  }
}

/** 归一化聊天增量负载 */
export function parseChatDeltaPayload(message: Ws.Envelope): Ws.ChatDeltaPayload | null {
  const data = asRecord(message.data)
  if (!data)
    return null
  const kind = data.kind === 'reasoning' || data.kind === 'tool_call' || data.kind === 'tool_result'
    ? data.kind
    : 'content'
  // 正文增量必须带文本；工具调用只有名称与入参
  if (kind === 'content' && typeof data.content !== 'string')
    return null
  return {
    conversationId: typeof data.conversationId === 'string' ? data.conversationId : undefined,
    kind,
    content: typeof data.content === 'string' ? data.content : undefined,
    name: typeof data.name === 'string' ? data.name : undefined,
    toolCallId: typeof data.toolCallId === 'string' ? data.toolCallId : undefined,
    arguments: data.arguments,
  }
}

/** 归一化模型用量：字段缺失或非法时返回 undefined */
function parseUsage(value: unknown): Ws.ChatUsage | undefined {
  const usage = asRecord(value)
  if (!usage)
    return undefined
  if (typeof usage.input !== 'number' || typeof usage.output !== 'number' || typeof usage.total !== 'number')
    return undefined
  return {
    input: usage.input,
    output: usage.output,
    total: usage.total,
  }
}

/** 归一化聊天完成负载 */
export function parseChatDonePayload(message: Ws.Envelope): Ws.ChatDonePayload {
  const data = asRecord(message.data)
  if (!data)
    return {}
  return {
    conversationId: typeof data.conversationId === 'string' ? data.conversationId : undefined,
    runId: typeof data.runId === 'string' ? data.runId : undefined,
    status: typeof data.status === 'string' ? data.status : undefined,
    finishReason: typeof data.finishReason === 'string' ? data.finishReason : undefined,
    usage: parseUsage(data.usage),
    citations: parseCitations(data.citations),
  }
}

/** 归一化知识库引用：缺少标题的条目丢弃，避免渲染空来源 */
function parseCitations(value: unknown): Ws.ChatCitation[] | undefined {
  if (!Array.isArray(value))
    return undefined
  return value
    .map((item): Ws.ChatCitation | null => {
      const data = asRecord(item)
      if (!data || typeof data.title !== 'string' || !data.title)
        return null
      return {
        spaceId: typeof data.spaceId === 'string' ? data.spaceId : undefined,
        folderId: typeof data.folderId === 'string' ? data.folderId : undefined,
        docId: typeof data.docId === 'string' ? data.docId : undefined,
        chunkId: typeof data.chunkId === 'string' ? data.chunkId : undefined,
        title: data.title,
        path: typeof data.path === 'string' ? data.path : undefined,
        snippet: typeof data.snippet === 'string' ? data.snippet : undefined,
        seq: typeof data.seq === 'number' ? data.seq : undefined,
        score: typeof data.score === 'number' ? data.score : undefined,
      }
    })
    .filter((item): item is Ws.ChatCitation => item !== null)
}

/** 归一化聊天错误负载 */
export function parseChatErrorPayload(message: Ws.Envelope): Ws.ChatErrorPayload | null {
  const data = asRecord(message.data)
  if (!data || typeof data.code !== 'string')
    return null
  return {
    code: data.code,
    message: typeof data.message === 'string' ? data.message : '',
  }
}

/** 归一化回复开始负载；缺少会话摘要时返回 null */
export function parseChatStartedPayload(message: Ws.Envelope): Ws.ChatStartedPayload | null {
  const data = asRecord(message.data)
  const conversation = data ? parseConversation(data.conversation) : null
  return conversation ? { conversation } : null
}

/** 归一化会话列表负载；非法条目逐条丢弃 */
export function parseChatConversationsPayload(message: Ws.Envelope): Ws.ChatConversationsPayload | null {
  const data = asRecord(message.data)
  if (!data || !Array.isArray(data.conversations))
    return null
  const conversations = data.conversations
    .map(parseConversation)
    .filter((item): item is Ws.ChatConversation => item !== null)
  return { conversations }
}

/** 归一化会话历史负载 */
export function parseChatHistoryPayload(message: Ws.Envelope): Ws.ChatHistoryPayload | null {
  const data = asRecord(message.data)
  if (!data)
    return null
  const conversation = parseConversation(data.conversation)
  if (!conversation || !Array.isArray(data.messages))
    return null
  const messages = data.messages
    .map(parseHistoryMessage)
    .filter((item): item is Ws.ChatHistoryMessage => item !== null)
  return { conversation, messages }
}

/** 归一化会话标题更新负载 */
export function parseChatConversationTitlePayload(message: Ws.Envelope): Ws.ChatConversationTitlePayload | null {
  const data = asRecord(message.data)
  if (!data || typeof data.conversationId !== 'string' || typeof data.title !== 'string')
    return null
  return { conversationId: data.conversationId, title: data.title }
}

/** 归一化会话删除完成负载 */
export function parseChatConversationDeletedPayload(message: Ws.Envelope): Ws.ChatConversationDeletedPayload | null {
  const data = asRecord(message.data)
  if (!data || typeof data.conversationId !== 'string' || !data.conversationId)
    return null
  return { conversationId: data.conversationId }
}

function parseConversation(value: unknown): Ws.ChatConversation | null {
  const data = asRecord(value)
  if (!data || typeof data.id !== 'string' || !data.id || typeof data.title !== 'string')
    return null
  return {
    id: data.id,
    title: data.title,
    titlePending: data.titlePending === true,
    lastMessageAt: typeof data.lastMessageAt === 'number' ? data.lastMessageAt : 0,
  }
}

function parseHistoryMessage(value: unknown): Ws.ChatHistoryMessage | null {
  const data = asRecord(value)
  if (!data || typeof data.id !== 'string' || typeof data.role !== 'string' || typeof data.content !== 'string')
    return null
  return {
    id: data.id,
    role: data.role,
    content: data.content,
    createdAt: typeof data.createdAt === 'number' ? data.createdAt : 0,
    attachments: Array.isArray(data.attachments)
      ? data.attachments
          .map(parseChatAttachment)
          .filter((item): item is Ws.ChatAttachment => item !== null)
      : [],
  }
}

/** 归一化附件快照；缺少 id / 名称的条目直接丢弃 */
function parseChatAttachment(value: unknown): Ws.ChatAttachment | null {
  const data = asRecord(value)
  if (!data || typeof data.fileId !== 'string' || !data.fileId || typeof data.name !== 'string')
    return null
  return {
    fileId: data.fileId,
    name: data.name,
    mime: typeof data.mime === 'string' ? data.mime : null,
    size: typeof data.size === 'number' ? data.size : 0,
    path: typeof data.path === 'string' ? data.path : null,
    batchId: typeof data.batchId === 'string' ? data.batchId : null,
    fileUrl: typeof data.fileUrl === 'string' ? data.fileUrl : null,
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function normalizeNoticeLevel(level: unknown): Ws.NoticePayload['level'] {
  return level === 'success' || level === 'warning' || level === 'error' || level === 'info'
    ? level
    : 'info'
}
