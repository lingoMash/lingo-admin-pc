import { request } from '../http'

/** 字典类型新增/编辑入参 */
export interface DictTypePayload {
  code: string
  name: string
  status?: 0 | 1
  remark?: string | null
}

/** 字典项新增/编辑入参 */
export interface DictItemPayload {
  typeId: string
  label: string
  value: string
  sort?: number
  status?: 0 | 1
  remark?: string | null
}

/** 菜单节点新增/编辑入参 */
export interface MenuPayload {
  pid: string | null
  type: Entity.MenuKind
  name: string
  title: string
  path?: string | null
  componentPath?: string | null
  icon?: string | null
  sort?: number
  toolId?: string | null
  meta?: Record<string, any>
  status?: 0 | 1
}

/** 用户资料编辑入参（可写字段全量覆盖，空值表示清空） */
export interface UserProfilePayload {
  nickname?: string | null
  gender?: 0 | 1 | null
  email?: string | null
  tel?: string | null
  remark?: string | null
}

/** 用户编辑入参：资料全量覆盖，部门 / 岗位 / 角色 / 状态可选变更 */
export interface UserUpdatePayload extends UserProfilePayload {
  deptId?: string | null
  postId?: string | null
  roleIds?: string[] | null
  status?: 0 | 1 | null
}

/** 新增用户入参 */
export interface UserCreatePayload {
  userName: string
  password: string
  nickname?: string | null
  gender?: 0 | 1 | null
  email?: string | null
  tel?: string | null
  remark?: string | null
  deptId: string
  postId: string
  roleIds?: string[]
  status?: 0 | 1
}

/** 岗位新增/编辑入参 */
export interface PostPayload {
  name: string
  description: string
  sort?: number
  status?: 0 | 1
}

/** 部门新增/编辑入参 */
export interface DeptPayload {
  pid: string | null
  name: string
  deptType: Entity.DeptType
  sort?: number
  leader?: string | null
  status?: 0 | 1
}

/** 角色新增入参：基本信息 + 可选授权 / 数据范围，一次提交 */
export interface RoleCreatePayload {
  code: string
  name: string
  dataScope?: Entity.DataScope
  visibilityScope?: Entity.VisibilityScope
  status?: 0 | 1
  remark?: string | null
  menuIds?: string[]
  toolIds?: string[]
  deptIds?: string[]
}

/** 角色编辑入参：基本信息必填，授权 / 数据范围按需提交 */
export interface RoleUpdatePayload {
  code: string
  name: string
  status?: 0 | 1
  remark?: string | null
  dataScope?: Entity.DataScope
  visibilityScope?: Entity.VisibilityScope
  menuIds?: string[]
  toolIds?: string[]
  deptIds?: string[]
}

/** 新建角色的候选配置 */
export interface RoleConfigOptions {
  menus: Entity.RoleMenuNode[]
  deptTree: Entity.Dept[]
}

// 获取所有用户信息
export function fetchUserPage(params?: {
  page?: number
  pageSize?: number
  userName?: string
  status?: number
  deptId?: string
}) {
  return request.Get<Service.ResponseResult<{ total: number, list: Entity.User[] }>>('/system/users', { params })
}

/** 新增用户 */
export function createUser(data: UserCreatePayload) {
  const methodInstance = request.Post<Service.ResponseResult<Entity.User>>('/system/users', data)
  methodInstance.meta = {
    // 新增用户报文含初始密码，强制加密
    encrypt: true,
  }
  return methodInstance
}

/** 编辑用户资料、部门、角色与状态 */
export function updateUser(id: string, data: UserUpdatePayload) {
  return request.Put<Service.ResponseResult<Entity.User>>(`/system/users/${id}`, data)
}

/** 启停用户 */
export function updateUserStatus(id: string, status: 0 | 1) {
  return request.Put<Service.ResponseResult<null>>(`/system/users/${id}/status`, { status })
}

/** 删除用户（逻辑删除） */
export function deleteUser(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/users/${id}`)
}

/** 重置用户密码 */
export function resetUserPassword(id: string, password: string) {
  const methodInstance = request.Put<Service.ResponseResult<null>>(`/system/users/${id}/password/reset`, { password })
  methodInstance.meta = {
    // 重置密码报文含新密码，强制加密
    encrypt: true,
  }
  return methodInstance
}

// 获取所有角色列表
export function fetchRoleList() {
  return request.Get<Service.ResponseResult<Entity.Role[]>>('/system/roles')
}

/** 新增角色 */
export function createRole(data: RoleCreatePayload) {
  return request.Post<Service.ResponseResult<Entity.Role>>('/system/roles', data)
}

/** 编辑角色 */
export function updateRole(id: string, data: RoleUpdatePayload) {
  return request.Put<Service.ResponseResult<Entity.Role>>(`/system/roles/${id}`, data)
}

/** 删除角色 */
export function deleteRole(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/roles/${id}`)
}

/** 新建角色候选配置（菜单树 + 部门树） */
export function fetchRoleConfigOptions() {
  return request.Get<Service.ResponseResult<RoleConfigOptions>>('/system/roles/config-options')
}

/** 角色授权配置（候选菜单树 / 已授权集合 / 部门树） */
export function fetchRoleGrants(id: string) {
  return request.Get<Service.ResponseResult<Entity.RoleGrants>>(`/system/roles/${id}/grants`)
}

/** 岗位清单（公共数据，供用户管理选择） */
export function fetchPosts() {
  return request.Get<Service.ResponseResult<Entity.Post[]>>('/system/posts')
}

/** 新增岗位 */
export function createPost(data: PostPayload) {
  return request.Post<Service.ResponseResult<Entity.Post>>('/system/posts', data)
}

/** 编辑岗位 */
export function updatePost(id: string, data: PostPayload) {
  return request.Put<Service.ResponseResult<Entity.Post>>(`/system/posts/${id}`, data)
}

/** 删除岗位 */
export function deletePost(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/posts/${id}`)
}

/** 部门树（按调用者管理范围返回） */
export function fetchDepts() {
  return request.Get<Service.ResponseResult<Entity.Dept[]>>('/system/depts')
}

/** 新增部门 */
export function createDept(data: DeptPayload) {
  return request.Post<Service.ResponseResult<Entity.Dept>>('/system/depts', data)
}

/** 编辑部门 */
export function updateDept(id: string, data: DeptPayload) {
  return request.Put<Service.ResponseResult<Entity.Dept>>(`/system/depts/${id}`, data)
}

/** 删除部门 */
export function deleteDept(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/depts/${id}`)
}

/**
 * 请求获取字典列表
 *
 * @param code - 字典编码，用于筛选特定的字典列表
 * @returns 返回的字典列表数据
 */
export function fetchDictList(code?: string) {
  return request.Get<Service.ResponseResult<Entity.Dict[]>>('/system/dicts', { params: { code } })
}

/** 全量启用字典（按字典编码聚合），前端统一读取入口 */
export function fetchDictBundle() {
  return request.Get<Service.ResponseResult<DictMap>>('/system/dicts/bundle')
}

/** 字典类型列表 */
export function fetchDictTypes() {
  return request.Get<Service.ResponseResult<Entity.DictType[]>>('/system/dict-types')
}

/** 新增字典类型 */
export function createDictType(data: DictTypePayload) {
  return request.Post<Service.ResponseResult<Entity.DictType>>('/system/dict-types', data)
}

/** 编辑字典类型 */
export function updateDictType(id: string, data: DictTypePayload) {
  return request.Put<Service.ResponseResult<Entity.DictType>>(`/system/dict-types/${id}`, data)
}

/** 删除字典类型（级联删除字典项） */
export function deleteDictType(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/dict-types/${id}`)
}

/** 管理端字典项列表（含停用项） */
export function fetchDictItems(typeId: string) {
  return request.Get<Service.ResponseResult<Entity.DictItem[]>>('/system/dict-items', { params: { typeId } })
}

/** 新增字典项 */
export function createDictItem(data: DictItemPayload) {
  return request.Post<Service.ResponseResult<Entity.DictItem>>('/system/dict-items', data)
}

/** 编辑字典项 */
export function updateDictItem(id: string, data: DictItemPayload) {
  return request.Put<Service.ResponseResult<Entity.DictItem>>(`/system/dict-items/${id}`, data)
}

/** 删除字典项 */
export function deleteDictItem(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/dict-items/${id}`)
}

/** 菜单节点列表（目录 / 菜单 / 按钮全量） */
export function fetchMenus() {
  return request.Get<Service.ResponseResult<Entity.Menu[]>>('/system/menus')
}

/** 新增菜单节点 */
export function createMenu(data: MenuPayload) {
  return request.Post<Service.ResponseResult<Entity.Menu>>('/system/menus', data)
}

/** 编辑菜单节点 */
export function updateMenu(id: string, data: MenuPayload) {
  return request.Put<Service.ResponseResult<Entity.Menu>>(`/system/menus/${id}`, data)
}

/** 删除菜单节点 */
export function deleteMenu(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/menus/${id}`)
}

/** 按钮绑定候选：全部已注册工具（平铺） */
export function fetchToolOptions() {
  return request.Get<Service.ResponseResult<Entity.Tool[]>>('/system/tools/options')
}

/** 工具管理列表入参：name 按名称/描述模糊匹配，status=all 查看全部，分页以功能模块为单位 */
export interface ToolListParams {
  name?: string
  exposure?: string
  status?: 'all' | 'registered' | 'disabled'
  page?: number
  pageSize?: number
}

/** 工具管理列表：按功能模块分组分页，total 为模块数 */
export function fetchToolPage(params?: ToolListParams) {
  return request.Get<Service.ResponseResult<{ total: number, list: Entity.ToolModuleGroup[] }>>('/system/tools', { params })
}

/** 工具详情（含 input / output schema） */
export function fetchToolDetail(id: string) {
  return request.Get<Service.ResponseResult<Entity.Tool>>(`/system/tools/${id}`)
}

/** 启停工具 */
export function updateToolStatus(id: string, status: 'registered' | 'disabled') {
  return request.Put<Service.ResponseResult<null>>(`/system/tools/${id}/status`, { status })
}

/** 删除工具（仅已停用且无按钮引用） */
export function deleteTool(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/tools/${id}`)
}

/** 在线调用测试：复用统一网关的鉴权、校验与审计 */
export function testTool(id: string, params: Record<string, any>) {
  return request.Post<Service.ResponseResult<any>>(`/system/tools/${id}/test`, params)
}

/** 登录日志分页入参 */
export interface LoginLogListParams {
  page?: number
  pageSize?: number
  userName?: string
  status?: 0 | 1
}

/** 登录日志分页查询（结果按调用者数据范围收窄） */
export function fetchLoginLogs(params?: LoginLogListParams) {
  return request.Get<Service.ResponseResult<{ total: number, list: Entity.LoginLog[] }>>('/logs/login', { params })
}

/** 操作日志分页入参 */
export interface OperLogListParams {
  page?: number
  pageSize?: number
  operatorId?: string
  module?: string
  action?: string
}

/** 操作日志分页查询（结果按调用者数据范围收窄） */
export function fetchOperLogs(params?: OperLogListParams) {
  return request.Get<Service.ResponseResult<{ total: number, list: Entity.OperLog[] }>>('/logs/oper', { params })
}

/** 配置参数新增入参 */
export interface ConfigCreatePayload {
  key: string
  name: string
  value?: string
  remark?: string | null
  status?: 0 | 1
}

/** 配置参数编辑入参：参数键不可修改 */
export interface ConfigUpdatePayload {
  name: string
  value?: string
  remark?: string | null
  status?: 0 | 1
}

/** 配置参数分页入参 */
export interface ConfigListParams {
  page?: number
  pageSize?: number
  keyword?: string
  status?: 0 | 1
}

/** 配置参数分页查询：keyword 匹配参数键或名称 */
export function fetchConfigPage(params?: ConfigListParams) {
  return request.Get<Service.ResponseResult<{ total: number, list: Entity.Config[] }>>('/system/configs', { params })
}

/** 按 key 查询启用中的配置参数（服务端读取命中缓存） */
export function fetchConfigByKey(key: string) {
  return request.Get<Service.ResponseResult<Entity.Config>>(`/system/configs/${encodeURIComponent(key)}`)
}

/** 新增配置参数 */
export function createConfig(data: ConfigCreatePayload) {
  return request.Post<Service.ResponseResult<Entity.Config>>('/system/configs', data)
}

/** 编辑配置参数（写成功后服务端使该键缓存失效） */
export function updateConfig(id: string, data: ConfigUpdatePayload) {
  return request.Put<Service.ResponseResult<Entity.Config>>(`/system/configs/${id}`, data)
}

/** 删除配置参数 */
export function deleteConfig(id: string) {
  return request.Delete<Service.ResponseResult<null>>(`/system/configs/${id}`)
}
