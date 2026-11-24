/// <reference path="../global.d.ts"/>

/* 日志实体：登录日志 / 操作日志 */
namespace Entity {

  /** 登录日志 */
  interface LoginLog {
    id: string
    userId?: string | null
    userName: string
    deptId?: string | null
    ip?: string | null
    userAgent?: string | null
    /** 1 成功 / 0 失败 */
    status: 0 | 1
    message?: string | null
    /** 毫秒时间戳 */
    loginTime: number
  }

  /** 操作日志 */
  interface OperLog {
    id: string
    userId?: string | null
    deptId?: string | null
    module: string
    action: string
    method?: string | null
    path?: string | null
    params?: any
    result?: string | null
    costMs?: number | null
    /** 毫秒时间戳 */
    operTime: number
  }
}
