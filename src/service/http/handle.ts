import { i18n } from '@/modules/i18n'
import { fetchUpdateToken } from '@/service'
import { useAuthStore } from '@/store'
import { $t, local } from '@/utils'
import {
  ERROR_NO_TIP_STATUS,
  ERROR_STATUS,
} from './config'

type ErrorStatus = keyof typeof ERROR_STATUS

/** 按稳定业务错误码取本地化文案；未收录的码返回 null 走回退 */
function translateErrorCode(code?: string) {
  if (!code)
    return null
  const key = `error.${code}`
  return i18n.global.te(key) ? $t(key) : null
}

/**
 * 业务错误文案优先级：
 * 1. error_code 命中 locales.error.* → 使用本地化文案；
 * 2. 中文环境 → 保留后端具体 message（更精确）；
 * 3. 其他语言 → 回退 HTTP 状态通用文案，避免英文界面出现中文。
 */
function resolveBusinessMessage(data: Record<string, any>, config: Required<Service.BackendConfig>) {
  const localized = translateErrorCode(data[config.errorCodeKey])
  if (localized)
    return localized

  if (i18n.global.locale.value === 'zh-CN' && data[config.msgKey])
    return data[config.msgKey]

  const status = data[config.codeKey] as ErrorStatus
  return $t(ERROR_STATUS[status] || ERROR_STATUS.default)
}

/**
 * @description: 处理请求成功，但返回后端服务器报错
 * @param {Response} response
 * @param {boolean} silent 后台静默请求不弹提示（如实时通道票据）
 * @return {*}
 */
export function handleResponseError(response: Response, silent = false) {
  const errorCode: ErrorStatus = response.status as ErrorStatus
  const error: Service.RequestError = {
    errorType: 'Response Error',
    code: errorCode,
    message: $t(ERROR_STATUS[errorCode] || ERROR_STATUS.default),
    data: null,
  }

  if (!silent)
    showError(error)

  return error
}

/**
 * @description:
 * @param {Record} data 接口返回的后台数据
 * @param {Service} config 后台字段配置
 * @param {boolean} silent 后台静默请求不弹提示（如实时通道票据）
 * @return {*}
 */
export function handleBusinessError(data: Record<string, any>, config: Required<Service.BackendConfig>, silent = false) {
  const { codeKey } = config
  const error: Service.RequestError = {
    errorType: 'Business Error',
    code: data[codeKey],
    message: resolveBusinessMessage(data, config),
    data: data.data,
  }

  if (!silent)
    showError(error)

  return error
}

/**
 * @description: 统一成功和失败返回类型
 * @param {any} data
 * @param {boolean} isSuccess
 * @return {*} result
 */
export function handleServiceResult(data: any, isSuccess: boolean = true) {
  const result = {
    isSuccess,
    errorType: null,
    ...data,
  }
  return result
}

/**
 * @description: 处理接口token刷新
 * @return {*}
 */
export async function handleRefreshToken() {
  const authStore = useAuthStore()
  const isAutoRefresh = import.meta.env.VITE_AUTO_REFRESH_TOKEN === 'Y'
  if (!isAutoRefresh) {
    await authStore.logout(false)
    return
  }

  // 刷新token
  const { data } = await fetchUpdateToken({ refreshToken: local.get('refreshToken') ?? '' })
  if (data) {
    local.set('accessToken', data.accessToken)
    local.set('refreshToken', data.refreshToken)
  }
  else {
    // 刷新失败，退出
    await authStore.logout(false)
  }
}

export function showError(error: Service.RequestError) {
  // 如果error不需要提示,则跳过
  const code = Number(error.code)
  if (ERROR_NO_TIP_STATUS.includes(code))
    return

  window.$message.error(error.message)
}
