/// <reference path="../global.d.ts"/>

/* 角色实体：授权唯一来源 */
namespace Entity {
  type RoleType = 'super' | 'admin' | 'user'

  /** 数据范围 */
  type DataScope = 'all' | 'dept' | 'dept_and_children' | 'self' | 'custom'

  /** 可见范围：谁能看到并选用该角色本身 */
  type VisibilityScope = 'all' | 'dept' | 'dept_and_children'

  interface Role {
    /** 角色 id（雪花 id，字符串传输） */
    id: string
    /** 角色编码（唯一） */
    code: string
    /** 角色名称 */
    name: string
    /** 数据范围 */
    dataScope: Entity.DataScope
    /** 归属部门 id（创建者部门），可见范围判定锚点 */
    ownerDeptId?: string | null
    /** 可见范围 */
    visibilityScope: Entity.VisibilityScope
    /** 1 启用 / 0 禁用 */
    status: 0 | 1
    remark?: string | null
    /** 已授权菜单数 */
    menuCount?: number
    /** 已授权工具数 */
    toolCount?: number
    /** 是否可编辑（super 角色为 false） */
    editable?: boolean
  }

  /** 角色授权树节点 */
  interface RoleMenuNode {
    id: string
    pid: string | null
    type: Entity.MenuKind
    name: string
    title: string
    toolId?: string | null
    children?: Entity.RoleMenuNode[]
  }

  /** 角色授权配置视图 */
  interface RoleGrants {
    role: Entity.Role
    editable: boolean
    menus: Entity.RoleMenuNode[]
    menuIds: string[]
    toolIds: string[]
    deptTree: Entity.Dept[]
    deptIds: string[]
  }
}
