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
  if (!data || typeof data.content !== 'string')
    return null
  return {
    sessionId: typeof data.sessionId === 'string' ? data.sessionId : undefined,
    content: data.content,
  }
}

/** 归一化聊天完成负载 */
export function parseChatDonePayload(message: Ws.Envelope): Ws.ChatDonePayload {
  const data = asRecord(message.data)
  if (!data)
    return {}
  return {
    sessionId: typeof data.sessionId === 'string' ? data.sessionId : undefined,
    finishReason: typeof data.finishReason === 'string' ? data.finishReason : undefined,
  }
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
