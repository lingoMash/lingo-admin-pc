/// <reference path="../global.d.ts"/>

/** 文件与存储连接实体 */
namespace Entity {
  /** 文件元数据：受控资源，按上传人部门归属 */
  interface FileItem {
    /** 文件 id（雪花 id，字符串传输） */
    id: string
    /** 所属存储连接 id */
    storageId: string
    /** 存储连接名称 */
    storageName: string
    /** local | s3 */
    driver: 'local' | 's3'
    /** 内容哈希（对象 key 由哈希派生） */
    hash: string
    /** 文件名 */
    name: string
    /** 扩展名 */
    ext?: string | null
    /** MIME 类型 */
    mime?: string | null
    /** 文件大小（字节） */
    size: number
    /** 归属部门 id */
    deptId: string
    /** 归属部门名称 */
    deptName?: string | null
    /** 上传人 id */
    createBy: string
    /** 上传人名称 */
    uploaderName?: string | null
    /** 临时下载链接（S3 预签名 / 本地签名） */
    url: string
    /** 链接失效时间（毫秒时间戳） */
    urlExpiresAt: number
    /** 上传时间（毫秒时间戳） */
    createdAt: number
  }

  /** 全局上传设置：跨存储连接统一生效 */
  interface StorageSettings {
    /** 单文件上传上限（MB） */
    maxUploadMb: number
    /** 最后修改人 id */
    updateBy?: string | null
    /** 更新时间（毫秒时间戳） */
    updatedAt?: number
  }

  /** 存储连接：全局配置，不参与数据范围 */
  interface StorageConnection {
    /** 连接 id（雪花 id，字符串传输） */
    id: string
    /** 连接名称 */
    name: string
    /** local | s3 */
    driver: 'local' | 's3'
    /** 本地存储根目录 */
    rootPath?: string | null
    /** S3 兼容端点 */
    endpoint?: string | null
    /** 区域 */
    region?: string | null
    /** 存储桶 */
    bucket?: string | null
    /** AccessKey */
    accessKey?: string | null
    /** SecretKey 是否已配置（不返回明文） */
    secretKeySet: boolean
    /** 是否默认连接 */
    isDefault: boolean
    /** 1 启用 / 0 停用 */
    status: 0 | 1
    /** 备注 */
    remark?: string | null
    /** 创建时间（毫秒时间戳） */
    createdAt?: number
    /** 更新时间（毫秒时间戳） */
    updatedAt?: number
  }
}
