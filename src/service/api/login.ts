import { request } from '../http'

export function fetchLogin(data: Api.Login.LoginParams) {
  const methodInstance = request.Post<Service.ResponseResult<Api.Login.Info>>('/auth/login', data)
  methodInstance.meta = {
    authRole: null,
    // 登录报文含账号密码，强制加密
    encrypt: true,
  }
  return methodInstance
}

/** 获取滑块挑战 */
export function fetchCaptcha() {
  const method = request.Get<Service.ResponseResult<Api.Login.CaptchaChallenge>>('/auth/captcha')
  method.meta = {
    authRole: null,
  }
  return method
}

/** 校验滑块并换取一次性票据 */
export function verifyCaptcha(data: { challengeId: string, x: number }) {
  const method = request.Post<Service.ResponseResult<Api.Login.CaptchaTicket>>('/auth/captcha/verify', data)
  method.meta = {
    authRole: null,
  }
  return method
}

export function fetchUpdateToken(data: { refreshToken: string }) {
  const method = request.Post<Service.ResponseResult<Pick<Api.Login.Info, 'accessToken' | 'refreshToken'>>>('/auth/refresh', data)
  method.meta = {
    authRole: 'refreshToken',
    // 刷新报文含 refreshToken，强制加密
    encrypt: true,
  }
  return method
}

export function fetchUserRoutes() {
  return request.Get<Service.ResponseResult<AppRoute.RowRoute[]>>('/auth/routes')
}

export function fetchLogout(data: { refreshToken?: string }) {
  return request.Post<Service.ResponseResult<null>>('/auth/logout', data)
}

export function fetchProfile() {
  return request.Get<Service.ResponseResult<Api.Login.Info>>('/auth/profile')
}

/** 上传本人头像（multipart：file） */
export function uploadAvatar(data: FormData) {
  return request.Post<Service.ResponseResult<{ avatar: string, avatarUrl: string, avatarExpiresAt: number }>>('/auth/avatar', data, {
    timeout: 0,
  })
}

/** 修改本人密码；成功后令牌失效，需要重新登录 */
export function changePassword(oldPassword: string, newPassword: string) {
  const methodInstance = request.Put<Service.ResponseResult<null>>('/auth/password', { oldPassword, newPassword })
  methodInstance.meta = {
    // 新旧密码明文不得出现在请求体中
    encrypt: true,
  }
  return methodInstance
}
