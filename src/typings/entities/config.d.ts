/// <reference path="../global.d.ts"/>

/** 配置参数实体：全局运行参数，不归属部门 */
namespace Entity {
  interface Config {
    /** 参数 id（雪花 id，字符串传输） */
    id: string
    /** 参数键（唯一，代码读取入口，创建后不可修改） */
    key: string
    /** 参数名称 */
    name: string
    /** 参数值 */
    value: string
    /** 备注 */
    remark?: string | null
    /** 1 启用 / 0 停用 */
    status: 0 | 1
    /** 创建时间（毫秒时间戳） */
    createdAt?: number
    /** 更新时间（毫秒时间戳） */
    updatedAt?: number
  }
}
