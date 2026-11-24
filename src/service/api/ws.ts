import { request } from '../http'

/** 获取一次性 WebSocket 连接票据（单次使用、短时有效） */
export function fetchWsTicket() {
  const method = request.Get<Service.ResponseResult<Ws.Ticket>>('/auth/ws-ticket')
  // 实时通道在后台重试，失败提示由客户端统一降噪，不弹全局错误
  method.meta = { silentError: true }
  return method
}

/** 手动推送入参 */
export interface RealtimePushRequest {
  scope: 'all' | 'user'
  userId?: string
  type: Ws.Category
  subtype: string
  data: Record<string, unknown>
}

/** 手动推送结果 */
export interface RealtimePushResult {
  delivered: number
  onlineUsers: number
  onlineConnections: number
}

/** 在线连接概览（仅 super） */
export function fetchRealtimeStatus() {
  return request.Get<Service.ResponseResult<Omit<RealtimePushResult, 'delivered'>>>('/system/ws/status')
}

/** 手动推送实时消息（仅 super） */
export function pushRealtimeMessage(data: RealtimePushRequest) {
  return request.Post<Service.ResponseResult<RealtimePushResult>>('/system/ws/push', data)
}
