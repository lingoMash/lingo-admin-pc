<script setup lang="ts">
import type { FormItemRule, TreeOption } from 'naive-ui'
import type { RoleCreatePayload, RoleUpdatePayload } from '@/service'
import { useThemeVars } from 'naive-ui'
import HelpInfo from '@/components/common/HelpInfo.vue'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { createRole, fetchRoleConfigOptions, fetchRoleGrants, updateRole } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const themeVars = useThemeVars()
/** 弹窗内样式变量：弹窗根节点由 Naive UI 渲染，主题色需经内联变量注入 */
const themeStyle = computed<Record<string, string>>(() => ({
  '--role-primary': themeVars.value.primaryColor,
  '--role-surface': themeVars.value.cardColor,
  '--role-border': themeVars.value.borderColor,
  '--role-muted': themeVars.value.textColor3,
  '--role-text': themeVars.value.textColor2,
  '--role-avatar-text': themeVars.value.baseColor,
}))

const { hasTool, hasPermission } = usePermission()
const { label, options: dictOptions } = useDict()
const canGrant = computed(() => hasTool('role.grant'))
const canScope = computed(() => hasTool('role.data_scope'))
/** 是否超级管理员：仅超管可设置「全部可见」 */
const isSuper = computed(() => hasPermission('super'))

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startSubmit, setFalse: endSubmit } = useBoolean(false)
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const scopeOptions = computed(() => dictOptions('data_scope'))

interface RoleForm {
  id?: string
  code: string
  name: string
  status: 0 | 1
  remark: string
}

const formDefault: RoleForm = {
  code: '',
  name: '',
  status: 1,
  remark: '',
}
const formModel = ref<RoleForm>({ ...formDefault })

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => $t(modalType.value === 'add' ? 'system.role.addTitle' : 'system.role.editTitle'))

/** 数据范围 */
const dataScope = ref<Entity.DataScope>('self')
/** 可见范围：谁能看到并选用该角色；默认本部门及以下，鼓励下级复用 */
const visibilityScope = ref<Entity.VisibilityScope>('dept_and_children')
const visibilityOptions = computed(() => [
  { label: $t('system.role.visibilityAll'), value: 'all', disabled: !isSuper.value },
  { label: $t('system.role.visibilityDept'), value: 'dept' },
  { label: $t('system.role.visibilityDeptAndChildren'), value: 'dept_and_children' },
])
const deptTree = ref<TreeOption[]>([])
const deptCheckedKeys = ref<Array<string | number>>([])
const isCustom = computed(() => dataScope.value === 'custom')

/** 功能授权 */
const grantTree = ref<TreeOption[]>([])
const checkedKeys = ref<Array<string | number>>([])
/** 父子联动：勾选父级连带子级，勾选子级补齐父级，取消父级连带取消子级 */
const cascade = ref(true)
/** 授权树展开状态与全选开关 */
const expandedKeys = ref<Array<string | number>>([])
const expandAll = ref(true)

function collectGrantKeys(nodes: TreeOption[], branchesOnly = false, result: string[] = []): string[] {
  nodes.forEach((node) => {
    const hasChildren = Boolean(node.children?.length)
    if (!branchesOnly || hasChildren)
      result.push(String(node.key))
    if (hasChildren)
      collectGrantKeys(node.children as TreeOption[], branchesOnly, result)
  })
  return result
}

const grantAllKeys = computed(() => collectGrantKeys(grantTree.value))
const grantBranchKeys = computed(() => collectGrantKeys(grantTree.value, true))
const allGranted = computed(() => grantAllKeys.value.length > 0 && checkedKeys.value.length === grantAllKeys.value.length)

function toggleGrantAll(value: boolean) {
  checkedKeys.value = value ? [...grantAllKeys.value] : []
}

function toggleExpandAll(value: boolean) {
  expandedKeys.value = value ? [...grantBranchKeys.value] : []
}

function handleExpandChange(keys: Array<string | number>) {
  expandedKeys.value = keys
  expandAll.value = keys.length === grantBranchKeys.value.length
}

/**
 * 授权树父子索引：开关开启时按 RuoYi 的父子联动处理勾选，
 * 并通过补齐祖先链路保证父级一并授权后菜单才可渲染。
 */
const parentKeyMap = new Map<string, string>()
const childKeyMap = new Map<string, string[]>()

function setGrantTree(nodes: TreeOption[]) {
  grantTree.value = nodes
  parentKeyMap.clear()
  childKeyMap.clear()
  indexGrantTree(nodes)
  expandedKeys.value = collectGrantKeys(nodes, true)
  expandAll.value = true
}

function indexGrantTree(nodes: TreeOption[], parentKey?: string) {
  nodes.forEach((node) => {
    const key = String(node.key)
    if (parentKey)
      parentKeyMap.set(key, parentKey)
    const childKeys = (node.children ?? []).map(child => String(child.key))
    if (childKeys.length)
      childKeyMap.set(key, childKeys)
    if (node.children?.length)
      indexGrantTree(node.children as TreeOption[], key)
  })
}

function selectAncestors(key: string, keys: Set<string>) {
  let parent = parentKeyMap.get(key)
  while (parent) {
    keys.add(parent)
    parent = parentKeyMap.get(parent)
  }
}

function selectDescendants(key: string, keys: Set<string>) {
  (childKeyMap.get(key) ?? []).forEach((child) => {
    keys.add(child)
    selectDescendants(child, keys)
  })
}

function unselectDescendants(key: string, keys: Set<string>) {
  (childKeyMap.get(key) ?? []).forEach((child) => {
    keys.delete(child)
    unselectDescendants(child, keys)
  })
}

function handleGrantCheck(keys: Array<string | number>) {
  // 关闭联动时完全独立勾选，不自动修改父级或子级
  if (!cascade.value) {
    checkedKeys.value = keys
    return
  }

  const next = new Set(keys.map(String))
  const prev = new Set(checkedKeys.value.map(String))
  const added = [...next].filter(key => !prev.has(key))
  const removed = [...prev].filter(key => !next.has(key))

  added.forEach((key) => {
    selectDescendants(key, next)
    selectAncestors(key, next)
  })
  removed.forEach(key => unselectDescendants(key, next))

  checkedKeys.value = [...next]
}

const menuSelectedCount = computed(() => checkedKeys.value.filter(key => !String(key).startsWith('tool:')).length)
const toolSelectedCount = computed(() => checkedKeys.value.filter(key => String(key).startsWith('tool:')).length)

async function openModal(type: ModalType = 'add', data?: Entity.Role) {
  modalType.value = type
  resetState()
  showModal()
  startLoading()
  try {
    if (type === 'edit' && data) {
      formModel.value = {
        id: data.id,
        code: data.code,
        name: data.name,
        status: data.status,
        remark: data.remark ?? '',
      }
      const res = await fetchRoleGrants(data.id)
      if (res.isSuccess) {
        const grants = res.data
        dataScope.value = grants.role.dataScope
        visibilityScope.value = grants.role.visibilityScope
        setGrantTree(toMenuTree(grants.menus))
        // 历史授权可能只存了子级、缺失父级，加载时补齐祖先链路
        const grantKeys = new Set<string>([
          ...grants.menuIds,
          ...grants.toolIds.map(id => `tool:${id}`),
        ])
        grantKeys.forEach(key => selectAncestors(key, grantKeys))
        checkedKeys.value = [...grantKeys]
        deptTree.value = toDeptTree(grants.deptTree)
        deptCheckedKeys.value = [...grants.deptIds]
      }
    }
    else {
      formModel.value = { ...formDefault }
      dataScope.value = 'self'
      visibilityScope.value = 'dept_and_children'
      const res = await fetchRoleConfigOptions()
      if (res.isSuccess) {
        setGrantTree(toMenuTree(res.data.menus))
        deptTree.value = toDeptTree(res.data.deptTree)
      }
    }
  }
  finally {
    endLoading()
  }
}

defineExpose({ openModal })

function resetState() {
  formModel.value = { ...formDefault }
  dataScope.value = 'self'
  visibilityScope.value = 'dept_and_children'
  deptTree.value = []
  deptCheckedKeys.value = []
  grantTree.value = []
  checkedKeys.value = []
  expandedKeys.value = []
  expandAll.value = true
  parentKeyMap.clear()
  childKeyMap.clear()
  cascade.value = true
}

function closeModal() {
  hiddenModal()
  endSubmit()
}

function toMenuTree(nodes: Entity.RoleMenuNode[], usedToolKeys = new Set<string>()): TreeOption[] {
  return nodes
    .filter(node => node.type !== 'button' || node.toolId)
    .map((node) => {
      let key: string = node.id
      if (node.type === 'button') {
        const base = `tool:${node.toolId}`
        key = usedToolKeys.has(base) ? `${base}:${node.id}` : base
        usedToolKeys.add(base)
      }
      return {
        key,
        label: node.title,
        children: node.children?.length ? toMenuTree(node.children, usedToolKeys) : undefined,
      }
    })
}

function toDeptTree(nodes: Entity.Dept[]): TreeOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: node.name,
    children: node.children?.length ? toDeptTree(node.children) : undefined,
  }))
}

const rules = computed<Record<string, FormItemRule | FormItemRule[]>>(() => ({
  code: {
    required: true,
    validator(_rule, value: string) {
      if (!value)
        return new Error($t('system.role.codeRequired'))
      if (!/^[a-z0-9_]+$/.test(value))
        return new Error($t('system.role.codeRule'))
      return true
    },
    trigger: ['input', 'blur'],
  },
  name: {
    required: true,
    message: $t('system.role.nameRequired'),
    trigger: ['input', 'blur'],
  },
}))

const formRef = ref()

async function submitModal() {
  await formRef.value?.validate()
  if (canScope.value && isCustom.value && deptCheckedKeys.value.length === 0) {
    window.$message.warning($t('system.role.customRequired'))
    return
  }

  const keys = checkedKeys.value.map(String)
  const menuIds = keys.filter(key => !key.startsWith('tool:'))
  const toolIds = keys
    .filter(key => key.startsWith('tool:'))
    .map(key => key.split(':')[1])
    .filter((id): id is string => Boolean(id))

  startSubmit()
  try {
    const base = {
      code: formModel.value.code.trim(),
      name: formModel.value.name.trim(),
      status: formModel.value.status,
      remark: formModel.value.remark.trim() || null,
    }

    const res = modalType.value === 'add'
      ? await createRole(buildCreatePayload(base, menuIds, toolIds))
      : await updateRole(formModel.value.id!, buildUpdatePayload(base, menuIds, toolIds))

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.role.createSuccess' : 'system.role.updateSuccess'))
      emit('success')
      closeModal()
    }
  }
  finally {
    endSubmit()
  }
}

function buildCreatePayload(
  base: Omit<RoleCreatePayload, 'dataScope' | 'menuIds' | 'toolIds' | 'deptIds'>,
  menuIds: string[],
  toolIds: string[],
): RoleCreatePayload {
  const payload: RoleCreatePayload = { ...base }
  payload.visibilityScope = visibilityScope.value
  if (canScope.value) {
    payload.dataScope = dataScope.value
    payload.deptIds = isCustom.value ? deptCheckedKeys.value.map(String) : []
  }
  else {
    payload.dataScope = 'self'
  }
  if (canGrant.value) {
    payload.menuIds = menuIds
    payload.toolIds = toolIds
  }
  return payload
}

function buildUpdatePayload(
  base: Omit<RoleUpdatePayload, 'dataScope' | 'menuIds' | 'toolIds' | 'deptIds'>,
  menuIds: string[],
  toolIds: string[],
): RoleUpdatePayload {
  const payload: RoleUpdatePayload = { ...base }
  payload.visibilityScope = visibilityScope.value
  if (canScope.value) {
    payload.dataScope = dataScope.value
    payload.deptIds = isCustom.value ? deptCheckedKeys.value.map(String) : []
  }
  if (canGrant.value) {
    payload.menuIds = menuIds
    payload.toolIds = toolIds
  }
  return payload
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    :mask-closable="false"
    preset="card"
    class="role-editor-modal"
    :style="themeStyle"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <template #header>
      <div class="role-editor-heading">
        <div class="role-editor-heading__title">
          {{ modalTitle }}
        </div>
      </div>
    </template>

    <n-spin :show="loading">
      <n-scrollbar class="role-editor-scroll">
        <n-form
          ref="formRef"
          :rules="rules"
          label-placement="top"
          :model="formModel"
          class="role-form"
        >
          <div class="role-layout">
            <div class="role-column role-column--settings">
              <section class="role-section">
                <header class="role-section__header">
                  <h3>{{ $t('system.role.sectionBasic') }}</h3>
                </header>

                <div class="role-identity">
                  <div class="role-identity__avatar">
                    {{ formModel.name.trim().slice(0, 1).toUpperCase() || '#' }}
                  </div>
                  <div class="role-identity__copy">
                    <strong>{{ formModel.name.trim() || $t('system.role.unnamedRole') }}</strong>
                    <span>{{ formModel.code.trim() || $t('system.role.codePlaceholder') }}</span>
                  </div>
                </div>

                <div class="role-form-grid">
                  <n-form-item path="name">
                    <template #label>
                      {{ $t('system.role.name') }}
                    </template>
                    <n-input v-model:value="formModel.name" :maxlength="32" />
                  </n-form-item>
                  <n-form-item path="code">
                    <template #label>
                      {{ $t('system.role.code') }}
                      <HelpInfo v-if="modalType === 'add'" :message="$t('system.role.codeTip')" />
                    </template>
                    <n-input
                      v-model:value="formModel.code"
                      :disabled="modalType === 'edit'"
                      :placeholder="$t('system.role.codePlaceholder')"
                    />
                  </n-form-item>
                </div>
                <n-form-item path="status" class="role-status">
                  <template #label>
                    {{ $t('system.role.status') }}
                    <HelpInfo :message="$t('system.role.statusTip')" />
                  </template>
                  <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
                    <template #checked>
                      {{ label('common_status', 1, '启用') }}
                    </template>
                    <template #unchecked>
                      {{ label('common_status', 0, '禁用') }}
                    </template>
                  </n-switch>
                </n-form-item>
              </section>

              <section class="role-section role-section--scope">
                <header class="role-section__header">
                  <h3>{{ $t('system.role.sectionScope') }}</h3>
                </header>

                <n-form-item path="visibilityScope">
                  <template #label>
                    {{ $t('system.role.visibilityScope') }}
                    <HelpInfo :message="$t('system.role.visibilityTip')" />
                  </template>
                  <n-select v-model:value="visibilityScope" :options="visibilityOptions" />
                </n-form-item>
                <n-form-item path="dataScope">
                  <template #label>
                    {{ $t('system.role.dataScope') }}
                    <HelpInfo :message="$t('system.role.scopeTip')" />
                  </template>
                  <n-select
                    v-model:value="dataScope"
                    :options="scopeOptions"
                    :disabled="!canScope"
                  />
                </n-form-item>
                <n-alert v-if="!canScope" type="info" :show-icon="false" class="role-inline-alert">
                  {{ $t('system.role.scopeDisabledTip') }}
                </n-alert>

                <div v-if="isCustom && canScope" class="role-dept-tree">
                  <div class="role-tree-caption">
                    <n-text depth="3">
                      {{ $t('system.role.customDeptsTip') }}
                    </n-text>
                    <n-tag size="small" round :bordered="false">
                      {{ deptCheckedKeys.length }}
                    </n-tag>
                  </div>
                  <n-scrollbar style="max-height: 180px">
                    <n-tree
                      block-line
                      checkable
                      default-expand-all
                      :data="deptTree"
                      :checked-keys="deptCheckedKeys"
                      :selectable="false"
                      @update:checked-keys="(keys: Array<string | number>) => deptCheckedKeys = keys"
                    />
                  </n-scrollbar>
                </div>

                <n-form-item :label="$t('system.role.remark')" path="remark" class="role-remark">
                  <n-input
                    v-model:value="formModel.remark"
                    type="textarea"
                    :maxlength="200"
                    :autosize="{ minRows: 1, maxRows: 4 }"
                    show-count
                  />
                </n-form-item>
              </section>
            </div>

            <section class="role-column role-column--grants">
              <header class="role-section__header">
                <h3>{{ $t('system.role.sectionGrant') }}</h3>
              </header>

              <div class="role-grants-toolbar">
                <div class="role-grant-switches">
                  <div class="role-cascade">
                    <span>{{ $t('system.role.cascade') }}</span>
                    <HelpInfo :message="$t('system.role.cascadeTip')" />
                    <n-switch v-model:value="cascade" size="small" :disabled="!canGrant" />
                  </div>
                  <div class="role-cascade">
                    <span>{{ $t('system.role.selectAll') }}</span>
                    <n-switch
                      :value="allGranted"
                      size="small"
                      :disabled="!canGrant"
                      @update:value="toggleGrantAll"
                    />
                  </div>
                  <div class="role-cascade">
                    <span>{{ $t('system.role.expandAll') }}</span>
                    <n-switch v-model:value="expandAll" size="small" @update:value="toggleExpandAll" />
                  </div>
                </div>
                <div class="role-grant-counts">
                  <n-tag size="small" round :bordered="false">
                    {{ $t('system.role.menuCount') }} · {{ menuSelectedCount }}
                  </n-tag>
                  <n-tag size="small" round :bordered="false">
                    {{ $t('system.role.toolCount') }} · {{ toolSelectedCount }}
                  </n-tag>
                </div>
              </div>

              <n-alert v-if="!canGrant" type="info" :show-icon="false" class="role-inline-alert">
                {{ $t('system.role.grantDisabledTip') }}
              </n-alert>
              <div class="role-grant-tree">
                <n-scrollbar class="role-grant-tree__scroll">
                  <n-tree
                    block-line
                    checkable
                    :disabled="!canGrant"
                    :cascade="false"
                    :data="grantTree"
                    :checked-keys="checkedKeys"
                    :expanded-keys="expandedKeys"
                    :selectable="false"
                    @update:checked-keys="handleGrantCheck"
                    @update:expanded-keys="handleExpandChange"
                  />
                </n-scrollbar>
              </div>
            </section>
          </div>
        </n-form>
      </n-scrollbar>
    </n-spin>
    <template #action>
      <n-space justify="end">
        <n-button @click="closeModal">
          {{ $t('common.cancel') }}
        </n-button>
        <n-button type="primary" :loading="submitLoading" @click="submitModal">
          {{ $t('common.submit') }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
/* 弹窗根节点由 Naive UI 渲染，需用全局选择器并提高优先级覆盖 .n-card 的 width: 100% */
:global(.n-modal.role-editor-modal) {
  width: min(800px, calc(100vw - 32px));
}

:global(.n-modal.role-editor-modal .n-card-header) {
  padding: 18px 22px 16px;
}

:global(.n-modal.role-editor-modal .n-card__content) {
  padding: 0;
}

:global(.n-modal.role-editor-modal .n-card__action) {
  padding: 14px 22px;
}

.role-editor-heading__title {
  font-size: 18px;
  font-weight: 650;
  letter-spacing: 0.01em;
}

:global(.role-editor-scroll) {
  max-height: 68vh;
}

.role-layout {
  display: grid;
  grid-template-columns: minmax(300px, 1fr) minmax(0, 1.15fr);
  align-items: stretch;
}

.role-column {
  min-width: 0;
  padding: 20px 22px;
}

.role-column--settings {
  background: color-mix(in srgb, var(--role-primary) 2.5%, var(--role-surface));
  border-right: 1px solid var(--role-border);
}

.role-column--grants {
  display: flex;
  flex-direction: column;
}

.role-section__header {
  margin-bottom: 16px;
}

.role-section__header h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  line-height: 22px;
}

.role-section--scope {
  margin-top: 4px;
  padding-top: 22px;
  border-top: 1px solid var(--role-border);
}

.role-identity {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 20px;
  padding: 14px;
  background: color-mix(in srgb, var(--role-primary) 6%, var(--role-surface));
  border: 1px solid color-mix(in srgb, var(--role-primary) 12%, var(--role-border));
  border-radius: 12px;
}

.role-identity__avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: var(--role-avatar-text);
  background: var(--role-primary);
  border-radius: 11px;
  box-shadow: 0 5px 16px color-mix(in srgb, var(--role-primary) 22%, transparent);
  font-size: 17px;
  font-weight: 700;
}

.role-identity__copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.role-identity__copy strong,
.role-identity__copy span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.role-identity__copy strong {
  font-size: 14px;
  font-weight: 650;
  line-height: 21px;
}

.role-identity__copy span {
  color: var(--role-muted);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
  line-height: 17px;
}

:global(.role-status) {
  margin-bottom: 0;
}

.role-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 12px;
}

:global(.role-form .n-form-item-label) {
  padding-bottom: 7px;
  font-size: 12px;
  font-weight: 600;
}

:global(.role-remark) {
  margin-bottom: 0;
}

:global(.role-inline-alert) {
  margin-bottom: 16px;
  border-radius: 8px;
}

.role-dept-tree,
.role-grant-tree {
  padding: 12px;
  background: color-mix(in srgb, var(--role-text) 2%, var(--role-surface));
  border: 1px solid var(--role-border);
  border-radius: 10px;
}

.role-tree-caption {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  line-height: 18px;
}

:global(.role-tree-caption .n-tag) {
  flex: 0 0 auto;
}

.role-grants-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.role-cascade,
.role-grant-counts {
  display: flex;
  gap: 8px;
  align-items: center;
}

.role-grant-switches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  align-items: center;
}

.role-cascade {
  min-height: 28px;
  font-size: 12px;
  font-weight: 600;
}

.role-grant-tree {
  flex: 1;
  padding: 8px 10px;
}

:global(.role-grant-tree__scroll) {
  height: clamp(300px, 44vh, 460px);
}

.role-grant-tree :deep(.n-tree-node),
.role-dept-tree :deep(.n-tree-node) {
  border-radius: 6px;
}

@media (max-width: 800px) {
  .role-layout {
    grid-template-columns: 1fr;
  }

  .role-column {
    padding: 20px;
  }

  .role-column--settings {
    border-right: 0;
    border-bottom: 1px solid var(--role-border);
  }

  :global(.role-editor-scroll) {
    max-height: 72vh;
  }
}

@media (max-width: 480px) {
  .role-form-grid {
    grid-template-columns: 1fr;
  }

  .role-identity {
    flex-wrap: wrap;
  }

  :global(.role-grant-tree__scroll) {
    height: 340px;
  }
}
</style>
