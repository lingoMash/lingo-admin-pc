import { request } from '../http'

/** 获取一次性 WebSocket 连接票据（单次使用、短时有效） */
export function fetchWsTicket() {
  const method = request.Get<Service.ResponseResult<Ws.Ticket>>('/auth/ws-ticket')
  // 实时通道在后台重试，失败提示由客户端统一降噪，不弹全局错误
  method.meta = { silentError: true }
  return method
}
