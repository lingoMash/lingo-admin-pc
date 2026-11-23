<script setup lang="ts">
import type { FormItemRule } from 'naive-ui'
import type { DeptPayload } from '@/service'
import HelpInfo from '@/components/common/HelpInfo.vue'
import { useBoolean, useDict } from '@/hooks'
import { createDept, updateDept } from '@/service'
import { $t } from '@/utils/i18n'

interface Props {
  depts?: Entity.Dept[]
}

const { depts = [] } = defineProps<Props>()

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { label, options: dictOptions } = useDict()

const deptTypeOptions = computed(() => dictOptions('dept_type'))

interface DeptForm {
  id?: string
  pid: string | null
  name: string
  deptType: Entity.DeptType
  sort: number
  leader: string
  status: 0 | 1
}

const formDefault: DeptForm = {
  pid: null,
  name: '',
  deptType: 'department',
  sort: 0,
  leader: '',
  status: 1,
}
const formModel = ref<DeptForm>({ ...formDefault })

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => $t(modalType.value === 'add' ? 'system.dept.addTitle' : 'system.dept.editTitle'))

function openModal(type: ModalType = 'add', data?: Entity.Dept, parent?: Entity.Dept) {
  modalType.value = type
  if (type === 'edit' && data) {
    formModel.value = {
      id: data.id,
      pid: data.pid,
      name: data.name,
      deptType: data.deptType,
      sort: data.sort,
      leader: data.leader ?? '',
      status: data.status,
    }
  }
  else {
    formModel.value = {
      ...formDefault,
      pid: parent?.id ?? null,
    }
  }
  showModal()
}

defineExpose({ openModal })

function closeModal() {
  hiddenModal()
  endLoading()
}

/** 排除自身及全部后代，避免把部门移动到自己的子树下 */
function collectSubtreeIds(node: Entity.Dept, result: Set<string> = new Set()) {
  result.add(node.id)
  node.children?.forEach(child => collectSubtreeIds(child, result))
  return result
}

function findNode(nodes: Entity.Dept[], id: string): Entity.Dept | undefined {
  for (const node of nodes) {
    if (node.id === id)
      return node
    const found = node.children ? findNode(node.children, id) : undefined
    if (found)
      return found
  }
}

const parentOptions = computed(() => {
  const excluded = new Set<string>()
  if (formModel.value.id) {
    const self = findNode(depts, formModel.value.id)
    if (self)
      collectSubtreeIds(self, excluded)
  }
  const build = (nodes: Entity.Dept[]): any[] =>
    nodes
      .filter(node => !excluded.has(node.id))
      .map(node => ({
        id: node.id,
        label: node.name,
        children: node.children?.length ? build(node.children) : undefined,
      }))
  return build(depts)
})

const rules = computed<Record<string, FormItemRule | FormItemRule[]>>(() => ({
  name: {
    required: true,
    message: $t('system.dept.nameRequired'),
    trigger: ['input', 'blur'],
  },
  deptType: {
    required: true,
    message: $t('system.dept.typeRequired'),
    trigger: ['change', 'blur'],
  },
}))

const formRef = ref()
async function submitModal() {
  await formRef.value?.validate()
  startLoading()
  try {
    const payload: DeptPayload = {
      pid: formModel.value.pid || null,
      name: formModel.value.name.trim(),
      deptType: formModel.value.deptType,
      sort: formModel.value.sort ?? 0,
      leader: formModel.value.leader.trim() || null,
      status: formModel.value.status,
    }
    const res = modalType.value === 'add'
      ? await createDept(payload)
      : await updateDept(formModel.value.id!, payload)

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.dept.createSuccess' : 'system.dept.updateSuccess'))
      emit('success')
      closeModal()
    }
  }
  finally {
    endLoading()
  }
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    :mask-closable="false"
    preset="card"
    :title="modalTitle"
    class="w-640px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-form
      ref="formRef"
      :rules="rules"
      label-placement="left"
      :label-width="100"
      :model="formModel"
    >
      <n-form-item path="pid">
        <template #label>
          {{ $t('system.dept.parent') }}
          <HelpInfo :message="$t('system.dept.parentTip')" />
        </template>
        <n-tree-select
          v-model:value="formModel.pid"
          filterable
          clearable
          :options="parentOptions"
          key-field="id"
          label-field="label"
          children-field="children"
          :placeholder="$t('common.selectPlaceholder')"
        />
      </n-form-item>
      <n-grid :cols="2" :x-gap="18">
        <n-form-item-grid-item :span="1" :label="$t('system.dept.name')" path="name">
          <n-input v-model:value="formModel.name" :maxlength="64" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.dept.type')" path="deptType">
          <n-select
            v-model:value="formModel.deptType"
            :options="deptTypeOptions"
            :placeholder="$t('common.selectPlaceholder')"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.dept.leader')" path="leader">
          <n-input v-model:value="formModel.leader" :maxlength="64" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" path="sort">
          <template #label>
            {{ $t('system.dept.sort') }}
            <HelpInfo :message="$t('system.dept.sortTip')" />
          </template>
          <n-input-number v-model:value="formModel.sort" :min="0" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.dept.status')" path="status">
          <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
            <template #checked>
              {{ label('common_status', 1, '启用') }}
            </template>
            <template #unchecked>
              {{ label('common_status', 0, '禁用') }}
            </template>
          </n-switch>
        </n-form-item-grid-item>
      </n-grid>
    </n-form>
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
