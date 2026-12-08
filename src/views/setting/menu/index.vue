<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteMenu, fetchMenus, fetchToolOptions } from '@/service'
import { arrayToTree, createIcon } from '@/utils'
import { $t } from '@/utils/i18n'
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
    window.$message.success($t('system.menu.deleteSuccess'))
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
    title: $t('system.menu.title'),
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.menu.name'),
    key: 'name',
    width: 180,
  },
  {
    title: $t('system.menu.type'),
    key: 'type',
    align: 'center',
    width: '6em',
    render: row => <NTag type={typeTagType[row.type]}>{label('menu_type', row.type, row.type)}</NTag>,
  },
  {
    title: $t('system.menu.icon'),
    align: 'center',
    key: 'icon',
    width: '6em',
    render: row => (row.icon ? createIcon(row.icon, { size: 20 }) : '-'),
  },
  {
    title: $t('system.menu.path'),
    key: 'path',
    render: row => (row.path ? renderProCopyableText(row.path) : '-'),
  },
  {
    title: $t('system.menu.componentPath'),
    key: 'componentPath',
    ellipsis: { tooltip: true },
    render: row => row.componentPath || '-',
  },
  {
    title: $t('system.menu.toolId'),
    key: 'toolId',
    ellipsis: { tooltip: true },
    render: row => (row.toolId != null ? toolNameMap.value.get(row.toolId) ?? `#${row.toolId}` : '-'),
  },
  {
    title: $t('system.menu.sort'),
    key: 'sort',
    align: 'center',
    width: '5em',
  },
  {
    title: $t('system.menu.hide'),
    key: 'hide',
    align: 'center',
    width: '5em',
    render: row => (row.meta?.hide === true ? <NTag type="info">{$t('common.yes')}</NTag> : '-'),
  },
  {
    title: $t('system.menu.status'),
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
    title: $t('common.actions'),
    align: 'center',
    key: 'actions',
    width: '16em',
    render: (row) => {
      return (
        <NSpace justify="center">
          <NButton size="small" onClick={() => tableModalRef.value!.openModal('view', row)}>
            {$t('common.view')}
          </NButton>
          {hasTool('menu.update') && (
            <NButton size="small" onClick={() => tableModalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('menu.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.menu.deleteConfirm'),
                trigger: () => <NButton size="small" type="error">{$t('common.delete')}</NButton>,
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
        {{ $t('common.create') }}
      </NButton>
    </template>

    <template #header-extra>
      <n-flex>
        <NButton type="primary" secondary @click="getMenus">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          {{ $t('common.reload') }}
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
