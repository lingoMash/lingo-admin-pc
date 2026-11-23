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
