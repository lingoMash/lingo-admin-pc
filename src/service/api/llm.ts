import { request } from '../http'

/** 附件签名链接：`url` 有时效，过期后需重新刷新 */
export interface AttachmentLink {
  fileId: string
  url: string
  /** 毫秒时间戳 */
  expiresAt: number
}

/** 批量刷新聊天附件签名链接（服务端按调用者数据范围过滤） */
export function fetchAttachmentLinks(fileIds: string[]) {
  return request.Post<Service.ResponseResult<{ files: AttachmentLink[] }>>('/llm/attachments/links', { fileIds })
}

/** 模型调用状态：只返回提供方与默认模型，不暴露端点与密钥 */
export interface LlmStatus {
  enabled: boolean
  provider?: string
  model?: string
}

/** 模型在线测试入参 */
export interface LlmTestPayload {
  prompt: string
  /** 覆盖系统提示；缺省使用服务端配置 */
  system?: string
  /** 覆盖默认模型 */
  model?: string
}

/** 模型用量 */
export interface LlmUsage {
  input: number
  output: number
  total: number
}

/** 模型工具调用 */
export interface LlmToolCall {
  id: string
  name: string
  arguments: unknown
}

/** 模型在线测试结果 */
export interface LlmTestResult {
  provider: string
  model: string
  content: string
  reasoning?: string | null
  finishReason?: string | null
  usage: LlmUsage
  toolCalls: LlmToolCall[]
}

/** 查询模型调用状态（仅超级管理员） */
export function fetchLlmStatus() {
  return request.Get<Service.ResponseResult<LlmStatus>>('/system/llm/status')
}

/** 发起一次非流式模型测试（仅超级管理员） */
export function testLlm(data: LlmTestPayload) {
  return request.Post<Service.ResponseResult<LlmTestResult>>('/system/llm/test', data)
}
