import { sm2, sm4 } from 'sm-crypto-v2'

/** SM2 公钥：构建期内置，与后端 SM2_PRIVATE_KEY 配对 */
const PUBLIC_KEY = import.meta.env.VITE_CRYPTO_PUBLIC_KEY ?? ''

/** 是否开启加密通信：构建期开关与 SM2 公钥必须同时具备 */
export const cryptoEnabled = import.meta.env.VITE_CRYPTO_ENABLED === 'Y' && PUBLIC_KEY.length > 0

/** 参与加密判断的最小方法结构 */
interface CryptoMethod {
  /** 请求体 */
  data?: unknown
  /** 请求元信息，加密密钥暂存在 cryptoKey */
  meta?: Record<string, any>
  /** 请求配置 */
  config: { headers: Record<string, any> }
}

/** 生成指定字节数的随机 hex 字符串 */
function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

/** 仅显式标记 encrypt 的接口参与加密；文件、表单与二进制请求始终跳过 */
function shouldEncrypt(method: CryptoMethod): boolean {
  if (method.meta?.encrypt !== true)
    return false
  if (method.meta?.isBlob || method.meta?.isFormPost)
    return false
  if (typeof FormData !== 'undefined' && method.data instanceof FormData)
    return false
  if (typeof URLSearchParams !== 'undefined' && method.data instanceof URLSearchParams)
    return false
  return true
}

/**
 * 为标记了 encrypt 的接口追加加密头与加密请求体。
 *
 * - 有请求体：SM4-CBC 加密 JSON，放入 `{ data }` 信封
 * - 无请求体：只携带密钥头，服务端用它加密响应
 */
export function encryptRequest(method: CryptoMethod) {
  if (!cryptoEnabled || !shouldEncrypt(method))
    return

  const key = randomHex(16)
  const iv = randomHex(16)
  method.config.headers['X-Encrypted'] = '1'
  method.config.headers['X-Encrypt-Key'] = sm2.doEncrypt(
    JSON.stringify({ key, iv }),
    PUBLIC_KEY,
    1,
  )

  if (method.data !== undefined && method.data !== null) {
    const plain = JSON.stringify(method.data)
    method.data = {
      data: sm4.encrypt(plain, key, { mode: 'cbc', iv, output: 'string' }),
    }
  }
  method.meta = { ...method.meta, cryptoKey: key }
}

/** 响应是否经过加密 */
export function isEncryptedResponse(response: Response): boolean {
  return response.headers.get('X-Encrypted') === '1'
}

/** 解密响应体并还原为 JSON；缺少上下文时抛错 */
export async function decryptResponse(response: Response, method: CryptoMethod): Promise<any> {
  const key = method.meta?.cryptoKey
  const iv = response.headers.get('X-Encrypt-IV')
  if (!key || !iv)
    throw new Error('缺少响应解密上下文')

  const envelope = await response.json() as { data?: string }
  if (!envelope?.data)
    throw new Error('响应密文缺失')

  const plain = sm4.decrypt(envelope.data, key, { mode: 'cbc', iv, output: 'string' })
  return JSON.parse(plain)
}
