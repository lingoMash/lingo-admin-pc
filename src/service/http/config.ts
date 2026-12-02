/** 默认实例的Aixos配置 */
export const DEFAULT_ALOVA_OPTIONS = {
  // 请求超时时间,默认15秒
  timeout: 15 * 1000,
}

/** 默认实例的后端字段配置 */
export const DEFAULT_BACKEND_OPTIONS = {
  codeKey: 'code',
  dataKey: 'data',
  msgKey: 'message',
  errorCodeKey: 'error_code',
  successCode: 200,
}

/** 请求不成功各种状态对应的 i18n key：运行时翻译，切换语言即时生效 */
export const ERROR_STATUS = {
  default: 'http.defaultTip',
  400: 'http.400',
  401: 'http.401',
  403: 'http.403',
  404: 'http.404',
  405: 'http.405',
  408: 'http.408',
  500: 'http.500',
  501: 'http.501',
  502: 'http.502',
  503: 'http.503',
  504: 'http.504',
  505: 'http.505',
}

/** 没有错误提示的code */
export const ERROR_NO_TIP_STATUS = [10000]
