import { request } from '../http'

/** 在线用户（按用户聚合；口径为本节点实时连接） */
export interface OnlineUser {
  /** 用户 id（雪花 id，字符串传输） */
  userId: string
  /** 登录账号 */
  userName: string
  /** 昵称 */
  nickname?: string | null
  /** 当前连接数 */
  connectionCount: number
  /** 最近一次连接的客户端 IP */
  ip?: string | null
  /** 最近一次连接的 User-Agent */
  userAgent?: string | null
  /** 在线起点（最早连接建立时间，毫秒时间戳） */
  connectedAt: number
}

/** 在线用户分页结果 */
export interface OnlineUserPage {
  total: number
  list: OnlineUser[]
}

/** 在线用户查询参数 */
export interface OnlineUserQuery {
  page?: number
  pageSize?: number
  /** 用户名 / 昵称 / IP 关键字 */
  keyword?: string
}

/** 强制下线结果 */
export interface OnlineKickResult {
  /** 目标用户 id */
  userId: string
  /** 目标用户账号 */
  userName: string
  /** 实际断开的连接数 */
  kickedConnections: number
}

/** 查询在线用户（按调用者数据范围收窄） */
export function fetchOnlineUsers(params?: OnlineUserQuery) {
  return request.Get<Service.ResponseResult<OnlineUserPage>>('/system/online/users', { params })
}

/** 强制指定用户下线（按用户全端生效） */
export function kickOnlineUser(userId: string) {
  return request.Delete<Service.ResponseResult<OnlineKickResult>>(`/system/online/users/${userId}`)
}
