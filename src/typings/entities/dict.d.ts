/// <reference path="../global.d.ts"/>

/* 字典实体：类型（可配置枚举）/ 字典项 / 前端消费结构 */
namespace Entity {

  /** 字典类型，如 gender、common_status */
  interface DictType {
    id: string
    /** 字典编码，前端按 code 拉取 */
    code: string
    /** 字典名称 */
    name: string
    /** 1 启用 / 0 禁用 */
    status: 0 | 1
    /** 字典项数量（列表展示） */
    itemCount?: number
    remark?: string | null
  }

  /** 字典项：某类型下的可选值与展示文案 */
  interface DictItem {
    id: string
    typeId: string
    label: string
    value: string
    sort: number
    status: 0 | 1
    remark?: string | null
  }

  /** 字典消费结构（label/value） */
  interface Dict {
    code?: string
    label: string
    value: string | number
    sort?: number
    remark?: string | null
  }
}
