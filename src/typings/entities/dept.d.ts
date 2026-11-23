/// <reference path="../global.d.ts"/>

/* 部门实体：树形组织单元，deptType 为宽松标签 */
namespace Entity {
  /** 部门类型：集团 / 部门 / 项目 / 小组 */
  type DeptType = 'group' | 'department' | 'project' | 'team'

  interface Dept {
    /** 部门 id（雪花 id，字符串传输） */
    id: string
    /** 父级部门 id，根节点为 null */
    pid: string | null
    /** 部门名称 */
    name: string
    /** 部门类型标签 */
    deptType: DeptType
    /** 同级排序 */
    sort: number
    /** 负责人 */
    leader?: string | null
    /** 1 启用 / 0 禁用 */
    status: 0 | 1
    /** 直属用户数 */
    userCount: number
    /** 子部门 */
    children?: Entity.Dept[]
  }
}
