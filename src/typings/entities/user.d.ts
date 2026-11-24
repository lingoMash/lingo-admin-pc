/// <reference path="../global.d.ts"/>

/** 用户数据库表字段 */
namespace Entity {
  interface User {
    /** 用户id（雪花 id，字符串传输） */
    id?: string
    /** 所属部门 id */
    deptId?: string
    /** 所属部门名称（列表展示） */
    deptName?: string | null
    /** 所属岗位 id */
    postId?: string | null
    /** 所属岗位名称（列表展示） */
    postName?: string | null
    /** 用户名 */
    userName?: string
    /* 用户头像 */
    avatar?: string
    /* 头像访问链接（按头像文件 id 签名生成，带时效） */
    avatarUrl?: string | null
    /* 用户性别 */
    gender?: 0 | 1
    /* 用户邮箱 */
    email?: string
    /* 用户昵称 */
    nickname?: string
    /* 用户电话 */
    tel?: string
    /** 用户角色类型 */
    role?: Entity.RoleType[]
    /** 用户所属角色（列表展示） */
    roles?: { id: string, code: string, name: string }[]
    /** 用户状态 */
    status?: 0 | 1
    /** 备注 */
    remark?: string
  }
}
