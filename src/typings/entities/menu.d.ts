/// <reference path="../global.d.ts"/>

/* 菜单实体：目录 / 菜单 / 按钮三类节点 */
namespace Entity {

  type MenuKind = 'dir' | 'menu' | 'button'

  interface Menu {
    id: string
    pid: string | null
    /** 节点类型：目录 / 菜单 / 按钮 */
    type: MenuKind
    /** 路由名称（唯一标识） */
    name: string
    /** 展示标题 */
    title: string
    path?: string | null
    componentPath?: string | null
    icon?: string | null
    sort: number
    /** 按钮绑定的工具 id */
    toolId?: string | null
    meta?: Record<string, any>
    status: 0 | 1
    children?: Entity.Menu[]
  }

  /** 工具注册项 */
  interface Tool {
    id: string
    name: string
    /** 功能模块：工具名首段（如 user.create → user） */
    module?: string
    description: string
    exposure: string
    status: string
    /** 入参 JSON Schema */
    inputSchema?: any
    /** 出参 JSON Schema */
    outputSchema?: any
    route?: string | null
    /** macro | manual */
    source?: string
    version?: string
    /** 仅超级管理员可用 */
    superOnly?: boolean
  }

  /** 工具管理列表：一个功能模块分组 */
  interface ToolModuleGroup {
    module: string
    tools: Entity.Tool[]
  }
}
