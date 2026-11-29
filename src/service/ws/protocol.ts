/** 与后端握手子协议保持一致的协议版本 */
export const PROTOCOL_VERSION = '1'

/** 握手子协议：服务端在 101 响应中回选 */
export const SUBPROTOCOL = `lingo.v${PROTOCOL_VERSION}`

/** 一次性票据在子协议列表中的前缀 */
export const TICKET_PROTOCOL_PREFIX = 'lingo.ticket.'

export const MESSAGE_TYPE = {
  SYSTEM: 'system',
  CHAT: 'chat',
} as const

export const SYSTEM_SUBTYPE = {
  READY: 'system.ready',
  PING: 'system.ping',
  PONG: 'system.pong',
  NOTICE: 'system.notice',
  ERROR: 'system.error',
  KICK: 'system.kick',
} as const

export const CHAT_SUBTYPE = {
  MESSAGE: 'chat.message',
  DELTA: 'chat.delta',
  DONE: 'chat.done',
  ERROR: 'chat.error',
  CANCEL: 'chat.cancel',
  CONVERSATION_LIST: 'chat.conversation.list',
  CONVERSATION_OPEN: 'chat.conversation.open',
  CONVERSATION_DELETE: 'chat.conversation.delete',
  CONVERSATIONS: 'chat.conversations',
  HISTORY: 'chat.history',
  STARTED: 'chat.started',
  TITLE: 'chat.conversation.title',
  DELETED: 'chat.conversation.deleted',
} as const

/** 生成上行信封；`requestId` 缺省时由调用方直接使用返回的 `id` 做关联 */
export function createEnvelope(
  type: Ws.Category,
  subtype: string,
  data: unknown = {},
  requestId?: string,
): Ws.Envelope {
  return {
    id: newMessageId(),
    type,
    subtype,
    ts: Date.now(),
    data,
    ...(requestId ? { requestId } : {}),
  }
}

/**
 * 归一化下行消息：结构不完整返回 `null`，由客户端统一丢弃并告警。
 * 未知分类 / 子分类原样保留，交给订阅方或通配监听处理，保证新旧端可共存。
 */
export function normalizeEnvelope(raw: unknown): Ws.Envelope | null {
  if (!raw || typeof raw !== 'object')
    return null

  const value = raw as Record<string, unknown>
  if (typeof value.id !== 'string' || !value.id)
    return null
  if (typeof value.type !== 'string' || !value.type)
    return null
  if (typeof value.subtype !== 'string' || !value.subtype.startsWith(`${value.type}.`))
    return null
  if (typeof value.ts !== 'number' || !Number.isFinite(value.ts))
    return null

  return {
    id: value.id,
    type: value.type as Ws.Category,
    subtype: value.subtype,
    ts: value.ts,
    requestId: typeof value.requestId === 'string' ? value.requestId : undefined,
    data: value.data ?? null,
  }
}

function newMessageId() {
  return globalThis.crypto?.randomUUID?.()
    ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
