import { $t, local } from '@/utils'
import { createAlova } from 'alova'
import { createServerTokenAuthentication } from 'alova/client'
import adapterFetch from 'alova/fetch'
import VueHook from 'alova/vue'
import type { VueHookType } from 'alova/vue'
import {
  DEFAULT_ALOVA_OPTIONS,
  DEFAULT_BACKEND_OPTIONS,
} from './config'
import { decryptResponse, encryptRequest, isEncryptedResponse } from './crypto'
import {
  handleBusinessError,
  handleRefreshToken,
  handleResponseError,
  handleServiceResult,
} from './handle'

const { onAuthRequired, onResponseRefreshToken } = createServerTokenAuthentication<VueHookType>({
  // 服务端判定token过期
  refreshTokenOnSuccess: {
    // 当服务端返回401时，表示token过期
    isExpired: async (response, method) => {
      const isExpired = method.meta && method.meta.isExpired
      if (isExpired)
        return false

      // 401 直接判定过期；其余状态只为兼容 body 中 code=401 的场景
      if (response.status === 401)
        return true

      try {
        const res = await response.clone().json()
        return res?.code === 401
      }
      catch {
        // 响应体为空或非 JSON（如 404/500 空响应）时不应中断请求链
        return false
      }
    },

    // 当token过期时触发，在此函数中触发刷新token
    handler: async (_response, method) => {
      // 此处采取限制，防止过期请求无限循环重发
      if (!method.meta)
        method.meta = { isExpired: true }
      else
        method.meta.isExpired = true

      await handleRefreshToken()
    },
  },
  // 添加token到请求头
  assignToken: (method) => {
    method.config.headers.Authorization = `Bearer ${local.get('accessToken')}`
  },
})

/** 请求失败提示限频：同一文案时间窗内只提示一次，避免启动阶段并发请求刷屏 */
const lastTipAt = new Map<string, number>()

function showRequestError(message: string, networkError: boolean) {
  const now = Date.now()
  const key = networkError ? 'network' : message
  const interval = networkError ? 3000 : 1000
  if (now - (lastTipAt.get(key) ?? 0) < interval)
    return
  lastTipAt.set(key, now)
  window.$message?.warning(message)
}

// docs path of alova.js https://alova.js.org/
export function createAlovaInstance(
  alovaConfig: Service.AlovaConfig,
  backendConfig?: Service.BackendConfig,
  crypto = true,
) {
  const _backendConfig = { ...DEFAULT_BACKEND_OPTIONS, ...backendConfig }
  const _alovaConfig = { ...DEFAULT_ALOVA_OPTIONS, ...alovaConfig }

  return createAlova({
    statesHook: VueHook,
    requestAdapter: adapterFetch(),
    cacheFor: null,
    baseURL: _alovaConfig.baseURL,
    timeout: _alovaConfig.timeout,

    beforeRequest: onAuthRequired((method) => {
      if (method.meta?.isFormPost) {
        method.config.headers['Content-Type'] = 'application/x-www-form-urlencoded'
        method.data = new URLSearchParams(method.data as URLSearchParams).toString()
      }
      // 仅标记 encrypt 的接口参与加密：追加加密标记、SM2 保护的 SM4 密钥与加密请求体
      if (crypto)
        encryptRequest(method)
      alovaConfig.beforeRequest?.(method)
    }),
    responded: onResponseRefreshToken({
      // 请求成功的拦截器
      onSuccess: async (response, method) => {
        const { status } = response

        if (status === 200) {
          // 返回blob数据
          if (method.meta?.isBlob)
            return response.blob()

          // 返回json数据：加密响应先用本次请求的 SM4 密钥解密
          const encrypted = crypto && isEncryptedResponse(response)
          let apiData: any
          try {
            apiData = encrypted
              ? await decryptResponse(response, method)
              : await response.json()
          }
          catch (error) {
            const message = encrypted
              ? '响应解密失败，请检查前后端加密配置'
              : (error as Error).message
            if (!method.meta?.silentError)
              window.$message?.error(message)
            return handleServiceResult({ code: 0, message, data: null }, false)
          }
          // 请求成功
          if (apiData[_backendConfig.codeKey] === _backendConfig.successCode)
            return handleServiceResult(apiData)

          // 业务请求失败
          const errorResult = handleBusinessError(apiData, _backendConfig, Boolean(method.meta?.silentError))
          return handleServiceResult(errorResult, false)
        }
        // 接口请求失败
        const errorResult = handleResponseError(response, Boolean(method.meta?.silentError))
        return handleServiceResult(errorResult, false)
      },
      onError: (error, method) => {
        // 后端不可达 / 断网统一为友好提示，并限频去重：
        // 路由守卫在启动阶段会并发拉取 profile / routes / dicts，逐条弹错误会刷屏
        const networkError = error instanceof TypeError || !navigator.onLine
        const message = networkError
          ? $t('http.network')
          : `[${method.type}] - [${method.url}] - ${(error as Error).message}`
        if (!method.meta?.silentError)
          showRequestError(message, networkError)

        // 返回统一失败结构，避免调用方解构 undefined 再次抛错
        return handleServiceResult({ code: 0, message, data: null }, false)
      },

      onComplete: async (_method) => {
        // 处理请求完成逻辑
      },
    }),
  })
}
