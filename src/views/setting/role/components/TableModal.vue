<script setup lang="ts">
import type { FormItemRule, TreeOption } from 'naive-ui'
import type { RoleCreatePayload, RoleUpdatePayload } from '@/service'
import HelpInfo from '@/components/common/HelpInfo.vue'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { createRole, fetchRoleConfigOptions, fetchRoleGrants, updateRole } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { hasTool } = usePermission()
const { label, options: dictOptions } = useDict()
const canGrant = computed(() => hasTool('role.grant'))
const canScope = computed(() => hasTool('role.data_scope'))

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
const deptTree = ref<TreeOption[]>([])
const deptCheckedKeys = ref<Array<string | number>>([])
const isCustom = computed(() => dataScope.value === 'custom')

/** 功能授权 */
const grantTree = ref<TreeOption[]>([])
const checkedKeys = ref<Array<string | number>>([])
/** 父子联动：勾选父级连带子级，勾选子级补齐父级，取消父级连带取消子级 */
const cascade = ref(true)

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
  deptTree.value = []
  deptCheckedKeys.value = []
  grantTree.value = []
  checkedKeys.value = []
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
    :title="modalTitle"
    class="w-900px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-spin :show="loading">
      <n-scrollbar style="max-height: 62vh">
        <n-flex vertical size="large" class="pr-6">
          <n-card size="small" :title="$t('system.role.sectionBasic')">
            <n-form
              ref="formRef"
              :rules="rules"
              label-placement="left"
              :label-width="96"
              :model="formModel"
            >
              <n-grid :cols="2" :x-gap="18">
                <n-form-item-grid-item :span="1" path="code">
                  <template #label>
                    {{ $t('system.role.code') }}
                    <HelpInfo v-if="modalType === 'add'" :message="$t('system.role.codeTip')" />
                  </template>
                  <n-input
                    v-model:value="formModel.code"
                    :disabled="modalType === 'edit'"
                    :placeholder="$t('system.role.codePlaceholder')"
                  />
                </n-form-item-grid-item>
                <n-form-item-grid-item :span="1" :label="$t('system.role.name')" path="name">
                  <n-input v-model:value="formModel.name" :maxlength="32" />
                </n-form-item-grid-item>
                <n-form-item-grid-item :span="1" :label="$t('system.role.status')" path="status">
                  <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
                    <template #checked>
                      {{ label('common_status', 1, '启用') }}
                    </template>
                    <template #unchecked>
                      {{ label('common_status', 0, '禁用') }}
                    </template>
                  </n-switch>
                </n-form-item-grid-item>
                <n-form-item-grid-item :span="1" path="dataScope">
                  <template #label>
                    {{ $t('system.role.dataScope') }}
                    <HelpInfo :message="$t('system.role.scopeTip')" />
                  </template>
                  <n-select
                    v-model:value="dataScope"
                    :options="scopeOptions"
                    :disabled="!canScope"
                  />
                </n-form-item-grid-item>
                <n-form-item-grid-item v-if="!canScope" :span="2">
                  <n-alert type="info" :show-icon="false">
                    {{ $t('system.role.scopeDisabledTip') }}
                  </n-alert>
                </n-form-item-grid-item>
                <n-form-item-grid-item :span="2" :label="$t('system.role.remark')" path="remark">
                  <n-input v-model:value="formModel.remark" type="textarea" :maxlength="200" show-count />
                </n-form-item-grid-item>
              </n-grid>
            </n-form>
          </n-card>

          <n-card v-if="isCustom && canScope" size="small" :title="$t('system.role.sectionScope')">
            <n-flex vertical>
              <n-text depth="3">
                {{ $t('system.role.customDeptsTip') }}
              </n-text>
              <n-scrollbar style="max-height: 24vh">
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
            </n-flex>
          </n-card>

          <n-card size="small" :title="$t('system.role.sectionGrant')">
            <n-alert v-if="!canGrant" type="info" :show-icon="false" class="mb-3">
              {{ $t('system.role.grantDisabledTip') }}
            </n-alert>
            <n-flex vertical>
              <n-flex align="center" justify="space-between">
                <n-flex align="center">
                  <span>{{ $t('system.role.cascade') }}</span>
                  <HelpInfo :message="$t('system.role.cascadeTip')" />
                  <n-switch v-model:value="cascade" :disabled="!canGrant" />
                </n-flex>
                <n-text depth="3">
                  {{ $t('system.role.selectedSummary', { menus: menuSelectedCount, tools: toolSelectedCount }) }}
                </n-text>
              </n-flex>
              <n-scrollbar style="max-height: 34vh">
                <n-tree
                  block-line
                  checkable
                  default-expand-all
                  :disabled="!canGrant"
                  :cascade="false"
                  :data="grantTree"
                  :checked-keys="checkedKeys"
                  :selectable="false"
                  @update:checked-keys="handleGrantCheck"
                />
              </n-scrollbar>
            </n-flex>
          </n-card>
        </n-flex>
      </n-scrollbar>
    </n-spin>
    <template #action>
      <n-space justify="center">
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
/* 滚动条留出右侧间距，避免遮住卡片边框 */
.pr-6 {
  padding-right: 12px;
}
</style>
