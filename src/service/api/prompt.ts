import { request } from '../http'

/** 提示词新增入参 */
export interface PromptCreatePayload {
  code: string
  name: string
  description?: string | null
  systemContent: string
  userContent: string
  customVariables: Record<string, string>
  outputSchema?: Record<string, any> | null
  toolMode?: 'auto' | 'none'
  status?: 0 | 1
}

/** 提示词编辑入参：versionNo 为乐观锁版本号 */
export interface PromptUpdatePayload {
  name: string
  description?: string | null
  systemContent: string
  userContent: string
  customVariables: Record<string, string>
  /** 缺失保留原值；显式 null 清空 */
  outputSchema?: Record<string, any> | null
  toolMode?: 'auto' | 'none'
  status?: 0 | 1
  versionNo: number
}

/** 预览入参 */
export interface PromptPreviewPayload {
  name?: string
  systemContent: string
  userContent: string
  customVariables: Record<string, string>
  outputSchema?: Record<string, any> | null
  toolMode?: 'auto' | 'none'
}

/** 灰度入参：目标版本、可选对照版本与比例 */
export interface PromptReleasePayload {
  versionNo: number
  /** 缺省由后端取小于目标版本的最近版本 */
  baselineVersionNo?: number
  /** 1–99 */
  percent: number
}

/** 提示词列表筛选 */
export function fetchPrompts(params?: { keyword?: string, status?: 0 | 1 }) {
  return request.Get<Service.ResponseResult<Entity.PromptSummary[]>>('/system/prompts', { params })
}

/** 提示词详情 */
export function fetchPrompt(id: string) {
  return request.Get<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}`)
}

/** 新增提示词 */
export function createPrompt(data: PromptCreatePayload) {
  return request.Post<Service.ResponseResult<Entity.Prompt>>('/system/prompts', data)
}

/** 编辑提示词（生成新版本） */
export function updatePrompt(id: string, data: PromptUpdatePayload) {
  return request.Put<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}`, data)
}

/** 删除提示词（历史保留） */
export function deletePrompt(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/prompts/${id}`)
}

/** 设为默认提示词 */
export function setDefaultPrompt(id: string) {
  return request.Put<Service.ResponseResult<Entity.PromptDefaultResult>>(`/system/prompts/${id}/default`)
}

/** 启停提示词 */
export function updatePromptStatus(id: string, status: 0 | 1) {
  return request.Put<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}/status`, { status })
}

/** 版本历史 */
export function fetchPromptVersions(id: string) {
  return request.Get<Service.ResponseResult<Entity.PromptVersion[]>>(`/system/prompts/${id}/versions`)
}

/** 回滚到指定版本 */
export function rollbackPrompt(id: string, versionNo: number) {
  return request.Post<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}/rollback`, { versionNo })
}

/** 开启 / 调整灰度 */
export function startPromptRelease(id: string, data: PromptReleasePayload) {
  return request.Put<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}/release`, data)
}

/** 停止灰度（流量回到当前版本） */
export function stopPromptRelease(id: string) {
  return request.Delete<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}/release`)
}

/** 灰度转正（目标版本复制为新版本） */
export function promotePromptRelease(id: string) {
  return request.Post<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}/release/promote`)
}

/** 一键回滚（对照版本复制为新版本） */
export function rollbackPromptRelease(id: string) {
  return request.Post<Service.ResponseResult<Entity.Prompt>>(`/system/prompts/${id}/release/rollback`)
}

/** 内置变量元数据 */
export function fetchPromptVariables() {
  return request.Get<Service.ResponseResult<Entity.PromptVariable[]>>('/system/prompts/variables')
}

/** 渲染预览（复用后端渲染器） */
export function previewPrompt(data: PromptPreviewPayload) {
  return request.Post<Service.ResponseResult<Entity.PromptPreview>>('/system/prompts/preview', data)
}

/** 显式评测当前版本（同步调用真实模型） */
export function evalPrompt(id: string) {
  // 评测同步串行执行全部 golden 任务，耗时必然超过全局 15 秒超时
  return request.Post<Service.ResponseResult<Entity.PromptEvalReport>>(`/system/prompts/${id}/eval`, undefined, {
    timeout: 0,
  })
}

/** 评测历史 */
export function fetchPromptEvals(id: string) {
  return request.Get<Service.ResponseResult<Entity.PromptEvalReport[]>>(`/system/prompts/${id}/evals`)
}
