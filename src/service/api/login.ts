import { request } from '../http'

interface Ilogin {
  userName: string
  password: string
}

export function fetchLogin(data: Ilogin) {
  const methodInstance = request.Post<Service.ResponseResult<Api.Login.Info>>('/auth/login', data)
  methodInstance.meta = {
    authRole: null,
  }
  return methodInstance
}

export function fetchUpdateToken(data: { refreshToken: string }) {
  const method = request.Post<Service.ResponseResult<Pick<Api.Login.Info, 'accessToken' | 'refreshToken'>>>('/auth/refresh', data)
  method.meta = {
    authRole: 'refreshToken',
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
  return request.Put<Service.ResponseResult<null>>('/auth/password', { oldPassword, newPassword })
}
