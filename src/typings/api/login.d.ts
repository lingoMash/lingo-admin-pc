/// <reference path="../global.d.ts"/>

namespace Api {
  namespace Login {
    /* 登录返回的用户字段, 该数据是根据用户表扩展而来, 部分字段可能需要覆盖，例如id */
    interface Info extends Entity.User {
      /** 用户id（雪花 id，字符串传输） */
      id: string
      /** 用户角色类型 */
      role: Entity.RoleType[]
      /** 访问token */
      accessToken: string
      /** 访问token */
      refreshToken: string
      /** 当前用户可调用的工具清单（仅来自角色授权） */
      tools?: string[]
      /** 是否必须先修改初始密码（首次登录 / 管理员重置后） */
      mustChangePassword?: boolean
    }

    /** 滑块挑战 */
    interface CaptchaChallenge {
      /** 挑战 id */
      challengeId: string
      /** 背景图 data URI */
      background: string
      /** 拼图块 data URI */
      puzzle: string
      /** 背景图宽度（逻辑像素） */
      width: number
      /** 背景图高度（逻辑像素） */
      height: number
      /** 拼图块边长（逻辑像素） */
      pieceSize: number
      /** 拼图块纵向位置 */
      pieceY: number
      /** 过期时间（毫秒时间戳） */
      expireAt: number
    }

    /** 滑块票据 */
    interface CaptchaTicket {
      /** 一次性登录票据 */
      captchaTicket: string
      /** 过期时间（毫秒时间戳） */
      expireAt: number
    }

    /** 登录入参 */
    interface LoginParams {
      /** 账号 */
      userName: string
      /** 密码 */
      password: string
      /** 触发验证后的一次性票据 */
      captchaTicket?: string
    }
  }
}
