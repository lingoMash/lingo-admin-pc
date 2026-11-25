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
