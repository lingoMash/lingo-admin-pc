import { request } from '../http'

/** 通知分组：0 通知 / 1 消息 / 2 待办（与通知中心分组一致） */
export type MessageNoticeType = 0 | 1 | 2

/** 通知级别：决定通知中心标签颜色 */
export type MessageLevel = 'info' | 'success' | 'warning' | 'error'

/** 推送范围：全部在线 / 指定用户 */
export type MessagePushScope = 'all' | 'users'

/** 可选推送用户（只含选择器所需字段） */
export interface MessageTarget {
  /** 用户 id（雪花 id，字符串传输） */
  id: string
  /** 登录账号 */
  userName: string
  /** 昵称 */
  nickname?: string | null
}

/** 可选推送用户分页结果 */
export interface MessageTargetPage {
  total: number
  list: MessageTarget[]
}

/** 推送入参 */
export interface MessagePushPayload {
  /** 推送范围 */
  scope: MessagePushScope
  /** 指定用户时必填 */
  userIds?: string[]
  /** 通知标题 */
  title: string
  /** 通知正文 */
  content: string
  /** 通知级别 */
  level: MessageLevel
  /** 通知分组 */
  type: MessageNoticeType
}

/** 推送结果 */
export interface MessagePushResult {
  /** 实际送达的连接数 */
  delivered: number
  /** 在线用户数 */
  onlineUsers: number
  /** 在线连接数 */
  onlineConnections: number
}

/** 站内信：接收人固定为当前登录用户 */
export interface UserMessage {
  /** 消息 id（雪花 id，字符串传输） */
  id: string
  /** 分组：0 通知 / 1 消息 / 2 待办 */
  type: MessageNoticeType
  /** 级别：决定标签颜色 */
  level: MessageLevel
  /** 标题 */
  title: string
  /** 正文 */
  content: string
  /** 发送人 id；系统触发时为空 */
  senderId?: string | null
  /** 发送人展示名；系统触发或发送人已删除时为空 */
  senderName?: string | null
  /** 是否已读 */
  isRead: boolean
  /** 创建时间（毫秒时间戳） */
  createdAt: number
}

/** 我的消息分页结果 */
export interface MessagePage {
  total: number
  list: UserMessage[]
}

/** 我的未读数：总数与三个分组分别统计 */
export interface MessageUnread {
  total: number
  notices: number
  messages: number
  todos: number
}

/** 我的消息分页 */
export function fetchMyMessages(params?: {
  page?: number
  pageSize?: number
  category?: MessageNoticeType
  unreadOnly?: boolean
}) {
  return request.Get<Service.ResponseResult<MessagePage>>('/system/messages', { params })
}

/** 我的未读数 */
export function fetchMessageUnread() {
  return request.Get<Service.ResponseResult<MessageUnread>>('/system/messages/unread')
}

/** 标记单条消息已读 */
export function markMessageRead(id: string) {
  return request.Put<Service.ResponseResult<{ id: string }>>(`/system/messages/${id}/read`)
}

/** 标记我的全部消息已读 */
export function markAllMessagesRead() {
  return request.Put<Service.ResponseResult<{ updated: number }>>('/system/messages/read-all')
}

/** 查询可选推送用户（按调用者数据范围收窄，仅启用账号） */
export function fetchMessageTargets(params?: {
  page?: number
  pageSize?: number
  keyword?: string
}) {
  return request.Get<Service.ResponseResult<MessageTargetPage>>('/system/messages/targets', { params })
}

/** 在线连接概览 */
export function fetchMessageStatus() {
  return request.Get<Service.ResponseResult<Omit<MessagePushResult, 'delivered'>>>('/system/messages/status')
}

/** 下发系统通知 */
export function pushMessage(data: MessagePushPayload) {
  return request.Post<Service.ResponseResult<MessagePushResult>>('/system/messages/push', data)
}
