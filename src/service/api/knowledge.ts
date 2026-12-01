import { request } from '../http'

/** 空间类型：个人 / 部门 / 公司 */
export type KbSpaceType = 'personal' | 'department' | 'company'

/** 文档状态（后端字符串枚举） */
export type KbDocumentStatus = 'draft' | 'parsing' | 'indexed' | 'failed' | 'archived'

/** 知识空间 */
export interface KbSpace {
  id: string
  name: string
  description: string | null
  spaceType: KbSpaceType
  spaceTypeLabel: string
  ownerId: string
  deptId: string | null
  /** 1 启用 / 2 归档 */
  status: number
  /** 调用者在该空间的有效等级：1 读 / 2 问 / 3 写 / 4 管理 */
  grantLevel: number
  grantLevelName: string
  createdBy: string
  updatedBy: string | null
  /** 毫秒时间戳 */
  createdAt: number
  updatedAt: number
}

/** 目录 */
export interface KbFolder {
  id: string
  spaceId: string
  parentId: string | null
  name: string
  ancestors: string
  summary: string | null
  /** 0 无 / 1 编译中 / 2 已编译 / 3 失败 */
  summaryStatus: number
  summaryVersion: number
  /** 0 无 / 1 AI 编译 / 2 人工编辑 */
  summarySource: number
  summaryPromptVersion: string | null
  summaryCompiledAt: number | null
  docCount: number
  sort: number
  createdAt: number
  updatedAt: number
}

/** 目录树节点 */
export interface KbFolderNode extends KbFolder {
  children: KbFolderNode[]
}

/** 文档 */
export interface KbDocument {
  id: string
  spaceId: string
  folderId: string
  title: string
  docType: string
  fileId: string | null
  sourceType: string
  externalId: string | null
  sourceUrl: string | null
  contentHash: string | null
  status: KbDocumentStatus
  /** 0 草稿 / 1 解析中 / 2 已索引 / 3 失败 / 4 归档 */
  statusCode: number
  chunkCount: number
  errorMsg: string | null
  createdAt: number
  updatedAt: number
}

/** 空间授权 */
export interface KbGrant {
  id: string
  spaceId: string
  roleId: string
  roleCode: string
  roleName: string
  grantLevel: number
  grantLevelName: string
  createdAt: number
  updatedAt: number
}

/** 异步任务：摄取 / 重建 / 编译 */
export interface KbIngestJob {
  id: string
  docId: string | null
  folderId: string | null
  jobType: string
  stage: string | null
  /** 0 排队 / 1 运行 / 2 成功 / 3 失败 / 4 死信 */
  status: number
  statusName: string
  attempt: number
  maxAttempts: number
  lastError: string | null
  createdAt: number
  updatedAt: number
}

/** 空间列表筛选 */
export interface KbSpaceListParams {
  keyword?: string
  spaceType?: KbSpaceType
  status?: number
}

/** 新建空间入参 */
export interface KbSpaceCreatePayload {
  name: string
  description?: string | null
  spaceType: KbSpaceType
  deptId?: string | null
}

/** 空间列表：只返回调用者可见空间，grantLevel 随调用者变化 */
export function fetchKbSpaces(params?: KbSpaceListParams) {
  return request.Get<Service.ResponseResult<KbSpace[]>>('/kb/spaces', { params })
}

/** 新建空间：个人库自助，部门 / 公司库需要 kb.space.manage */
export function createKbSpace(data: KbSpaceCreatePayload) {
  return request.Post<Service.ResponseResult<KbSpace>>('/kb/spaces', data)
}

/** 编辑空间名称与描述 */
export function updateKbSpace(id: string, data: { name: string, description?: string | null }) {
  return request.Put<Service.ResponseResult<KbSpace>>(`/kb/spaces/${id}`, data)
}

/** 启停 / 归档空间 */
export function setKbSpaceStatus(id: string, status: number) {
  return request.Put<Service.ResponseResult<KbSpace>>(`/kb/spaces/${id}/status`, { status })
}

/** 删除空间：同步软删目录、文档并清空授权 */
export function deleteKbSpace(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/kb/spaces/${id}`)
}

/** 目录树 */
export function fetchKbFolders(spaceId: string) {
  return request.Get<Service.ResponseResult<KbFolderNode[]>>(`/kb/spaces/${spaceId}/folders`)
}

/** 新建目录 */
export function createKbFolder(spaceId: string, data: { parentId: string | null, name: string, sort?: number }) {
  return request.Post<Service.ResponseResult<KbFolder>>(`/kb/spaces/${spaceId}/folders`, data)
}

/** 编辑目录：重命名或移动 */
export function updateKbFolder(
  spaceId: string,
  folderId: string,
  data: { parentId: string | null, name: string, sort?: number },
) {
  return request.Put<Service.ResponseResult<KbFolder>>(`/kb/spaces/${spaceId}/folders/${folderId}`, data)
}

/** 删除空目录 */
export function deleteKbFolder(spaceId: string, folderId: string) {
  return request.Delete<Service.ResponseResult<null>>(`/kb/spaces/${spaceId}/folders/${folderId}`)
}

/** 文档分页筛选 */
export interface KbDocumentListParams {
  keyword?: string
  status?: number
  folderId?: string
  page?: number
  pageSize?: number
}

/** 文档分页：folderId 精确匹配，不含子目录 */
export function fetchKbDocuments(spaceId: string, params?: KbDocumentListParams) {
  return request.Get<Service.ResponseResult<{ total: number, list: KbDocument[] }>>(
    `/kb/spaces/${spaceId}/documents`,
    { params },
  )
}

/** 文档详情 */
export function fetchKbDocument(spaceId: string, documentId: string) {
  return request.Get<Service.ResponseResult<KbDocument>>(`/kb/spaces/${spaceId}/documents/${documentId}`)
}

/** 编辑文档标题与所属目录 */
export function updateKbDocument(spaceId: string, documentId: string, data: { folderId: string, title: string }) {
  return request.Put<Service.ResponseResult<KbDocument>>(`/kb/spaces/${spaceId}/documents/${documentId}`, data)
}

/** 删除文档：同步删除切片并回写目录计数 */
export function deleteKbDocument(spaceId: string, documentId: string) {
  return request.Delete<Service.ResponseResult<null>>(`/kb/spaces/${spaceId}/documents/${documentId}`)
}

/** 文件入库：创建文档记录并入队摄取，v1 仅支持 Markdown / TXT */
export function ingestKbFile(data: {
  spaceId: string
  folderId: string
  fileId: string
  title?: string
  docType?: string
}) {
  return request.Post<Service.ResponseResult<{ document: KbDocument, job: KbIngestJob }>>('/kb/ingest', data)
}

/** 重建文档切片 */
export function reindexKbDocument(spaceId: string, documentId: string) {
  return request.Post<Service.ResponseResult<{ job: KbIngestJob }>>(
    `/kb/spaces/${spaceId}/documents/${documentId}/reindex`,
  )
}

/** 人工编辑目录概要：versionNo 为乐观锁版本号 */
export function updateKbFolderSummary(spaceId: string, folderId: string, data: { summary: string, versionNo: number }) {
  return request.Put<Service.ResponseResult<KbFolder>>(`/kb/spaces/${spaceId}/folders/${folderId}/summary`, data)
}

/** 管理员重建目录概要 */
export function rebuildKbFolderSummary(spaceId: string, folderId: string) {
  return request.Post<Service.ResponseResult<{ job: KbIngestJob }>>(
    `/kb/spaces/${spaceId}/folders/${folderId}/summary/rebuild`,
  )
}

/** 空间授权列表：个人空间不允许授权 */
export function fetchKbGrants(spaceId: string) {
  return request.Get<Service.ResponseResult<KbGrant[]>>(`/kb/spaces/${spaceId}/grants`)
}

/** 整体替换空间授权 */
export function replaceKbGrants(spaceId: string, grants: Array<{ roleId: string, grantLevel: number }>) {
  return request.Put<Service.ResponseResult<KbGrant[]>>(`/kb/spaces/${spaceId}/grants`, { grants })
}
