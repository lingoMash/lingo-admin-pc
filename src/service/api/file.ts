import { request } from '../http'

/** 文件分页查询参数 */
export interface FileListParams {
  page?: number
  pageSize?: number
  keyword?: string
  storageId?: string
  mime?: string
}

/** 存储连接新增 / 编辑入参 */
export interface StoragePayload {
  name: string
  /** local | s3 */
  driver: 'local' | 's3'
  rootPath?: string | null
  endpoint?: string | null
  region?: string | null
  bucket?: string | null
  accessKey?: string | null
  /** 编辑时留空表示保持原值 */
  secretKey?: string | null
  status?: 0 | 1
  remark?: string | null
}

/** 文件分页列表 */
export function fetchFiles(params?: FileListParams) {
  return request.Get<Service.ResponseResult<{ total: number, list: Entity.FileItem[] }>>('/system/files', { params })
}

/** 上传文件（multipart：file / storageId）；大小上限由后端全局设置校验 */
export function uploadFile(data: FormData) {
  return request.Post<Service.ResponseResult<Entity.FileItem>>('/system/files', data, {
    timeout: 0,
  })
}

/** 删除文件 */
export function deleteFile(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/files/${id}`)
}

/** 存储连接清单 */
export function fetchStorages() {
  return request.Get<Service.ResponseResult<Entity.StorageConnection[]>>('/system/storages')
}

/** 新增存储连接 */
export function createStorage(data: StoragePayload) {
  return request.Post<Service.ResponseResult<Entity.StorageConnection>>('/system/storages', data)
}

/** 编辑存储连接 */
export function updateStorage(id: string, data: StoragePayload) {
  return request.Put<Service.ResponseResult<Entity.StorageConnection>>(`/system/storages/${id}`, data)
}

/** 删除存储连接 */
export function deleteStorage(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/storages/${id}`)
}

/** 设为默认连接 */
export function setDefaultStorage(id: string) {
  return request.Put<Service.ResponseResult<Entity.StorageConnection>>(`/system/storages/${id}/default`)
}

/** 测试连接 */
export function testStorage(id: string) {
  return request.Post<Service.ResponseResult<{ ok: boolean }>>(`/system/storages/${id}/test`)
}

/** 全局上传设置 */
export function fetchStorageSettings() {
  return request.Get<Service.ResponseResult<Entity.StorageSettings>>('/system/storages/settings')
}

/** 修改全局上传设置（单文件上限，MB） */
export function updateStorageSettings(maxUploadMb: number) {
  return request.Put<Service.ResponseResult<Entity.StorageSettings>>('/system/storages/settings', { maxUploadMb })
}
