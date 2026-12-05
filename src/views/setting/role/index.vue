<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import CopyText from '@/components/custom/CopyText.vue'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteRole, fetchRoleList } from '@/service'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NPopconfirm, NSpace, NTag } from 'naive-ui'
import TableModal from './components/TableModal.vue'

const { hasTool } = usePermission()
const { label } = useDict()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const roles = ref<Entity.Role[]>([])
const tableModalRef = ref<InstanceType<typeof TableModal>>()

const scopeColor: Record<Entity.DataScope, NaiveUI.ThemeColor> = {
  all: 'error',
  dept_and_children: 'warning',
  dept: 'primary',
  custom: 'info',
  self: 'default',
}
const visibilityColor: Record<Entity.VisibilityScope, NaiveUI.ThemeColor> = {
  all: 'error',
  dept_and_children: 'warning',
  dept: 'primary',
}
function visibilityScopeText(scope: Entity.VisibilityScope): string {
  const map: Record<Entity.VisibilityScope, string> = {
    all: $t('system.role.visibilityAll'),
    dept: $t('system.role.visibilityDept'),
    dept_and_children: $t('system.role.visibilityDeptAndChildren'),
  }
  return map[scope] ?? scope
}

onMounted(() => {
  getRoles()
})

async function getRoles() {
  startLoading()
  try {
    const res = await fetchRoleList()
    if (res.isSuccess)
      roles.value = res.data ?? []
  }
  finally {
    endLoading()
  }
}

async function handleDelete(row: Entity.Role) {
  const res = await deleteRole(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.role.deleteSuccess'))
    getRoles()
  }
}

const columns: DataTableColumns<Entity.Role> = [
  {
    title: $t('system.role.name'),
    key: 'name',
    minWidth: 160,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.role.code'),
    key: 'code',
    width: 180,
    render: row => <CopyText value={row.code} />,
  },
  {
    title: $t('system.role.dataScope'),
    key: 'dataScope',
    align: 'center',
    width: '10em',
    render: row => (
      <NTag type={scopeColor[row.dataScope]}>
        {label('data_scope', row.dataScope, row.dataScope)}
      </NTag>
    ),
  },
  {
    title: $t('system.role.visibilityScope'),
    key: 'visibilityScope',
    align: 'center',
    width: '10em',
    render: row => (
      <NTag type={visibilityColor[row.visibilityScope]}>
        {visibilityScopeText(row.visibilityScope)}
      </NTag>
    ),
  },
  {
    title: $t('system.role.menuCount'),
    key: 'menuCount',
    align: 'center',
    width: '6em',
    render: row => row.menuCount ?? 0,
  },
  {
    title: $t('system.role.toolCount'),
    key: 'toolCount',
    align: 'center',
    width: '6em',
    render: row => row.toolCount ?? 0,
  },
  {
    title: $t('system.role.status'),
    key: 'status',
    align: 'center',
    width: '6em',
    render: row => (
      <NTag type={row.status === 1 ? 'success' : 'default'}>
        {label('common_status', row.status, String(row.status))}
      </NTag>
    ),
  },
  {
    title: $t('system.role.remark'),
    key: 'remark',
    ellipsis: { tooltip: true },
    render: row => row.remark || '-',
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '13em',
    fixed: 'right',
    render: (row) => {
      const editable = row.editable !== false
      return (
        <NSpace justify="center">
          {hasTool('role.update') && (
            <NButton size="small" disabled={!editable} onClick={() => tableModalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('role.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.role.deleteConfirm', { name: row.name }),
                trigger: () => <NButton size="small" type="error" disabled={!editable}>{$t('common.delete')}</NButton>,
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
      <NButton v-if="hasTool('role.create')" type="primary" @click="tableModalRef!.openModal('add')">
        <template #icon>
          <icon-park-outline-add-one />
        </template>
        {{ $t('system.role.create') }}
      </NButton>
    </template>
    <template #header-extra>
      <NFlex>
        <NButton type="primary" secondary @click="getRoles">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          {{ $t('common.reload') }}
        </NButton>
      </NFlex>
    </template>
    <n-data-table
      :row-key="(row: Entity.Role) => row.id"
      :columns="columns"
      :data="roles"
      :loading="loading"
      size="small"
      :scroll-x="1300"
    />
    <TableModal ref="tableModalRef" @success="getRoles" />
  </n-card>
</template>
