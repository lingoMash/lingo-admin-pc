<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteMenu, fetchMenus, fetchToolOptions } from '@/service'
import { arrayToTree, createIcon } from '@/utils'
import { NButton, NPopconfirm, NSpace, NTag } from 'naive-ui'
import { renderProCopyableText } from 'pro-naive-ui'
import TableModal from './components/TableModal.vue'

const { hasTool } = usePermission()
const { label } = useDict()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const menus = ref<Entity.Menu[]>([])
const tableData = ref<Entity.Menu[]>([])
const tools = ref<Entity.Tool[]>([])
const tableModalRef = ref<InstanceType<typeof TableModal>>()

const toolNameMap = computed(() => new Map(tools.value.map(tool => [tool.id, tool.name])))

onMounted(() => {
  getMenus()
  getTools()
})

async function getMenus() {
  startLoading()
  try {
    const res = await fetchMenus()
    if (res.isSuccess) {
      menus.value = res.data ?? []
      tableData.value = arrayToTree(menus.value.map(item => ({ ...item })))
    }
  }
  finally {
    endLoading()
  }
}

async function getTools() {
  const res = await fetchToolOptions()
  if (res.isSuccess)
    tools.value = res.data ?? []
}

async function handleDelete(row: Entity.Menu) {
  const res = await deleteMenu(row.id)
  if (res.isSuccess) {
    window.$message.success('删除成功')
    getMenus()
  }
}

const typeTagType: Record<Entity.MenuKind, NaiveUI.ThemeColor> = {
  dir: 'primary',
  menu: 'warning',
  button: 'info',
}

const columns: DataTableColumns<Entity.Menu> = [
  {
    title: '标题',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: '名称',
    key: 'name',
    width: 180,
  },
  {
    title: '类型',
    key: 'type',
    align: 'center',
    width: '6em',
    render: row => <NTag type={typeTagType[row.type]}>{label('menu_type', row.type, row.type)}</NTag>,
  },
  {
    title: '图标',
    align: 'center',
    key: 'icon',
    width: '6em',
    render: row => (row.icon ? createIcon(row.icon, { size: 20 }) : '-'),
  },
  {
    title: '路由路径',
    key: 'path',
    render: row => (row.path ? renderProCopyableText(row.path) : '-'),
  },
  {
    title: '组件路径',
    key: 'componentPath',
    ellipsis: { tooltip: true },
    render: row => row.componentPath || '-',
  },
  {
    title: '绑定工具',
    key: 'toolId',
    ellipsis: { tooltip: true },
    render: row => (row.toolId != null ? toolNameMap.value.get(row.toolId) ?? `#${row.toolId}` : '-'),
  },
  {
    title: '排序',
    key: 'sort',
    align: 'center',
    width: '5em',
  },
  {
    title: '隐藏',
    key: 'hide',
    align: 'center',
    width: '5em',
    render: row => (row.meta?.hide === true ? <NTag type="info">是</NTag> : '-'),
  },
  {
    title: '状态',
    key: 'status',
    align: 'center',
    width: '5em',
    render: row => (
      <NTag type={row.status === 1 ? 'success' : 'default'}>
        {label('common_status', row.status, String(row.status))}
      </NTag>
    ),
  },
  {
    title: '操作',
    align: 'center',
    key: 'actions',
    width: '16em',
    render: (row) => {
      return (
        <NSpace justify="center">
          <NButton size="small" onClick={() => tableModalRef.value!.openModal('view', row)}>
            查看
          </NButton>
          {hasTool('menu.update') && (
            <NButton size="small" onClick={() => tableModalRef.value!.openModal('edit', row)}>
              编辑
            </NButton>
          )}
          {hasTool('menu.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => '确认删除',
                trigger: () => <NButton size="small" type="error">删除</NButton>,
              }}
            </NPopconfirm>
          )}
        </NSpace>
      )
    },
  },
]
</script>

<template>
  <n-card>
    <template #header>
      <NButton v-if="hasTool('menu.create')" type="primary" @click="tableModalRef!.openModal('add')">
        <template #icon>
          <icon-park-outline-add-one />
        </template>
        新建
      </NButton>
    </template>

    <template #header-extra>
      <n-flex>
        <NButton type="primary" secondary @click="getMenus">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          刷新
        </NButton>
      </n-flex>
    </template>
    <n-data-table
      :row-key="(row: Entity.Menu) => row.id" :columns="columns" :data="tableData"
      :loading="loading"
      size="small"
      :scroll-x="1400"
    />
    <TableModal ref="tableModalRef" :menus="menus" :tools="tools" @success="getMenus" />
  </n-card>
</template>
