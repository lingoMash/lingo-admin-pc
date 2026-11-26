<script setup lang="ts">
import type { FormItemRule } from 'naive-ui'
import type { MenuPayload } from '@/service'
import HelpInfo from '@/components/common/HelpInfo.vue'
import { Regex } from '@/constants'
import { useBoolean, useDict } from '@/hooks'
import { createMenu, updateMenu } from '@/service'

interface Props {
  menus?: Entity.Menu[]
  tools?: Entity.Tool[]
}

const { menus = [], tools = [] } = defineProps<Props>()

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { label, options: dictOptions } = useDict()

const menuTypeOptions = computed(() => dictOptions('menu_type'))

interface MenuForm {
  id?: string
  pid: string | null
  type: Entity.MenuKind
  name: string
  title: string
  path: string
  componentPath: string
  icon: string
  sort: number
  toolId: string | null
  /** 仅目录 / 菜单有效：不在侧边菜单显示，但仍保留路由与授权能力 */
  hide: boolean
  meta: Record<string, any>
  status: 0 | 1
}

const formDefault: MenuForm = {
  pid: null,
  type: 'menu',
  name: '',
  title: '',
  path: '',
  componentPath: '',
  icon: '',
  sort: 0,
  toolId: null,
  hide: false,
  meta: {},
  status: 1,
}
const formModel = ref<MenuForm>({ ...formDefault })

type ModalType = 'add' | 'view' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => {
  const titleMap: Record<ModalType, string> = {
    add: '添加',
    view: '查看',
    edit: '编辑',
  }
  return `${titleMap[modalType.value]}菜单`
})
const isView = computed(() => modalType.value === 'view')
const isEdit = computed(() => modalType.value === 'edit')

function openModal(type: ModalType = 'add', data?: Entity.Menu, parent?: Entity.Menu) {
  modalType.value = type
  if ((type === 'edit' || type === 'view') && data) {
    formModel.value = {
      id: data.id,
      pid: data.pid,
      type: data.type,
      name: data.name,
      title: data.title,
      path: data.path ?? '',
      componentPath: data.componentPath ?? '',
      icon: data.icon ?? '',
      sort: data.sort,
      toolId: data.toolId ?? null,
      hide: data.meta?.hide === true,
      meta: data.meta ?? {},
      status: data.status,
    }
  }
  else {
    formModel.value = {
      ...formDefault,
      pid: parent?.id ?? null,
      type: parent?.type === 'menu' ? 'button' : 'menu',
    }
  }
  showModal()
}

function closeModal() {
  hiddenModal()
  endLoading()
}

defineExpose({ openModal })

const parentOptions = computed(() => {
  const allowed: Entity.MenuKind[] = formModel.value.type === 'button' ? ['menu'] : ['dir']
  return buildParentOptions(menus, formModel.value.id, allowed)
})

/** 父级候选树：仅目录/菜单参与，排除自身及后代，非允许类型置为禁用 */
function buildParentOptions(
  nodes: Entity.Menu[],
  excludeId: string | undefined,
  allowed: Entity.MenuKind[],
) {
  const excluded = new Set<string>()
  if (excludeId != null) {
    const collect = (id: string) => {
      excluded.add(id)
      nodes.filter(node => node.pid === id).forEach(node => collect(node.id))
    }
    collect(excludeId)
  }

  const candidates = nodes.filter(node => node.type !== 'button' && !excluded.has(node.id))
  const map = new Map<string, any>()
  candidates.forEach((node) => {
    map.set(node.id, { ...node, children: [] as any[] })
  })
  const roots: any[] = []
  map.forEach((node) => {
    const parent = node.pid != null ? map.get(node.pid) : undefined
    if (parent)
      parent.children.push(node)
    else
      roots.push(node)
  })

  const toOption = (node: any): any => ({
    id: node.id,
    label: `${node.title}（${node.name}）`,
    disabled: !allowed.includes(node.type),
    children: node.children.length > 0 ? node.children.map(toOption) : undefined,
  })
  return roots.map(toOption)
}

/** 已被其它按钮绑定的工具：一个工具只能关联一个菜单节点 */
const boundToolIds = computed(() => new Set(
  menus
    .filter(item => item.type === 'button' && item.id !== formModel.value.id && item.toolId != null)
    .map(item => item.toolId as string),
))

const toolOptions = computed(() => tools.map((tool) => {
  const bound = boundToolIds.value.has(tool.id) && formModel.value.toolId !== tool.id
  return {
    label: `${tool.name} - ${tool.description}${bound ? '（已绑定）' : ''}`,
    value: tool.id,
    disabled: bound,
  }
}))

function onTypeChange() {
  if (formModel.value.type === 'dir') {
    formModel.value.componentPath = ''
    formModel.value.toolId = null
  }
  else if (formModel.value.type === 'menu') {
    formModel.value.toolId = null
  }
  else {
    formModel.value.path = ''
    formModel.value.componentPath = ''
  }
  // 切换类型后父级候选会变化，已有父级若不合法则清空
  const allowedParentType = formModel.value.type === 'button' ? 'menu' : 'dir'
  const parent = menus.find(item => item.id === formModel.value.pid)
  if (parent && parent.type !== allowedParentType)
    formModel.value.pid = null
}

const rules = computed(() => {
  const result: Record<string, FormItemRule | FormItemRule[]> = {
    name: {
      required: true,
      validator(_rule: FormItemRule, value: string) {
        if (!value)
          return new Error('请输入菜单名称')
        if (!new RegExp(Regex.RouteName).test(value))
          return new Error('菜单只能包含英文数字_!@#$%^&*~-')
        return true
      },
      trigger: 'blur',
    },
    title: {
      required: true,
      message: '请输入菜单标题',
      trigger: ['input', 'blur'],
    },
  }
  if (formModel.value.type === 'menu') {
    result.path = {
      required: true,
      message: '请输入路由路径',
      trigger: ['input', 'blur'],
    }
    result.componentPath = {
      required: true,
      message: '请输入组件路径',
      trigger: ['input', 'blur'],
    }
  }
  if (formModel.value.type === 'button') {
    result.toolId = {
      required: true,
      type: 'string',
      message: '请选择绑定的工具',
      trigger: ['change', 'blur'],
    }
  }
  return result
})

const formRef = ref()
async function submitModal() {
  await formRef.value?.validate()
  startLoading()
  try {
    const type = formModel.value.type
    const meta: Record<string, any> = { ...(formModel.value.meta ?? {}) }
    if (formModel.value.hide)
      meta.hide = true
    else
      delete meta.hide
    const payload: MenuPayload = {
      pid: formModel.value.pid ?? null,
      type,
      name: formModel.value.name.trim(),
      title: formModel.value.title.trim(),
      path: type === 'button' ? null : formModel.value.path?.trim() || null,
      componentPath: type === 'menu' ? formModel.value.componentPath?.trim() || null : null,
      icon: formModel.value.icon?.trim() || null,
      sort: formModel.value.sort ?? 0,
      toolId: type === 'button' ? formModel.value.toolId : null,
      meta,
      status: formModel.value.status ?? 1,
    }
    const res = modalType.value === 'add'
      ? await createMenu(payload)
      : await updateMenu(formModel.value.id!, payload)

    if (res.isSuccess) {
      window.$message.success(modalType.value === 'add' ? '新增成功' : '编辑成功')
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
    class="w-780px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-form
      ref="formRef"
      :rules="rules" label-placement="left" :label-width="100"
      :model="formModel"
      :disabled="isView"
    >
      <n-grid :cols="2" :x-gap="18">
        <n-form-item-grid-item :span="2" path="pid">
          <template #label>
            父级节点
            <HelpInfo message="目录可挂目录/菜单，菜单可挂按钮；不填写为顶级节点" />
          </template>
          <n-tree-select
            v-model:value="formModel.pid" filterable clearable :options="parentOptions" key-field="id"
            label-field="label" children-field="children" placeholder="请选择父级节点"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" label="节点类型" path="type">
          <n-radio-group v-model:value="formModel.type" :disabled="isEdit || isView" @update:value="onTypeChange">
            <n-space>
              <n-radio v-for="item in menuTypeOptions" :key="item.value" :value="item.value">
                {{ item.label }}
              </n-radio>
            </n-space>
          </n-radio-group>
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" label="菜单名称" path="name">
          <n-input v-model:value="formModel.name" placeholder="Eg: dictionarySetting" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" label="标题" path="title">
          <n-input v-model:value="formModel.title" placeholder="Eg: 字典设置" />
        </n-form-item-grid-item>
        <n-form-item-grid-item v-if="formModel.type !== 'button'" :span="2" label="路由路径" path="path">
          <n-input v-model:value="formModel.path" placeholder="Eg: /setting/dictionary" />
        </n-form-item-grid-item>
        <n-form-item-grid-item v-if="formModel.type === 'menu'" :span="2" label="组件路径" path="componentPath">
          <n-input v-model:value="formModel.componentPath" placeholder="Eg: /setting/dictionary/index.vue" />
        </n-form-item-grid-item>
        <n-form-item-grid-item v-if="formModel.type !== 'button'" :span="1" label="图标" path="icon">
          <icon-select v-model:value="formModel.icon" :disabled="isView" />
        </n-form-item-grid-item>
        <n-form-item-grid-item v-if="formModel.type === 'button'" :span="2" label="绑定工具" path="toolId">
          <n-select
            v-model:value="formModel.toolId" filterable clearable :options="toolOptions"
            placeholder="选择按钮对应的能力单元"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" path="sort">
          <template #label>
            排序
            <HelpInfo message="数字越小，同级中越靠前" />
          </template>
          <n-input-number v-model:value="formModel.sort" :min="0" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" label="状态" path="status">
          <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
            <template #checked>
              {{ label('common_status', 1, '启用') }}
            </template>
            <template #unchecked>
              {{ label('common_status', 0, '禁用') }}
            </template>
          </n-switch>
        </n-form-item-grid-item>
        <n-form-item-grid-item v-if="formModel.type === 'menu'" :span="2" path="hide">
          <template #label>
            隐藏菜单
            <HelpInfo message="开启后不在侧边菜单显示，但路由与角色授权仍然生效，适合只需授权、无需导航入口的功能" />
          </template>
          <n-switch v-model:value="formModel.hide">
            <template #checked>
              是
            </template>
            <template #unchecked>
              否
            </template>
          </n-switch>
        </n-form-item-grid-item>
      </n-grid>
    </n-form>
    <template v-if="!isView" #action>
      <n-space justify="center">
        <n-button @click="closeModal">
          取消
        </n-button>
        <n-button type="primary" :loading="submitLoading" @click="submitModal">
          提交
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped></style>
