/// <reference path="../global.d.ts"/>

/** 岗位实体：公共配置，不归属部门 */
namespace Entity {
  interface Post {
    /** 岗位 id（雪花 id，字符串传输） */
    id: string
    /** 岗位名称 */
    name: string
    /** 岗位说明（必填） */
    description: string
    /** 排序 */
    sort: number
    /** 1 启用 / 0 禁用 */
    status: 0 | 1
    /** 创建时间（毫秒时间戳） */
    createdAt?: number
    /** 更新时间（毫秒时间戳） */
    updatedAt?: number
  }
}
