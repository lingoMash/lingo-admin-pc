<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteDept, fetchDepts } from '@/service'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NPopconfirm, NSpace, NTag } from 'naive-ui'
import TableModal from './components/TableModal.vue'

const { hasTool } = usePermission()
const { label } = useDict()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const depts = ref<Entity.Dept[]>([])
const modalRef = ref<InstanceType<typeof TableModal>>()

const typeColor: Record<Entity.DeptType, NaiveUI.ThemeColor> = {
  group: 'error',
  department: 'primary',
  project: 'warning',
  team: 'info',
}

onMounted(() => {
  getDepts()
})

async function getDepts() {
  startLoading()
  try {
    const res = await fetchDepts()
    if (res.isSuccess)
      depts.value = res.data ?? []
  }
  finally {
    endLoading()
  }
}

async function handleDelete(row: Entity.Dept) {
  const res = await deleteDept(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.dept.deleteSuccess'))
    getDepts()
  }
}

const columns: DataTableColumns<Entity.Dept> = [
  {
    title: $t('system.dept.name'),
    key: 'name',
    minWidth: 220,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.dept.type'),
    key: 'deptType',
    align: 'center',
    width: '8em',
    render: row => (
      <NTag type={typeColor[row.deptType]}>
        {label('dept_type', row.deptType, row.deptType)}
      </NTag>
    ),
  },
  {
    title: $t('system.dept.leader'),
    key: 'leader',
    align: 'center',
    width: '8em',
    render: row => row.leader || '-',
  },
  {
    title: $t('system.dept.memberCount'),
    key: 'userCount',
    align: 'center',
    width: '6em',
  },
  {
    title: $t('system.dept.sort'),
    key: 'sort',
    align: 'center',
    width: '6em',
  },
  {
    title: $t('system.dept.status'),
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
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '17em',
    render: (row) => {
      return (
        <NSpace justify="center">
          {hasTool('dept.create') && (
            <NButton size="small" onClick={() => modalRef.value!.openModal('add', undefined, row)}>
              {$t('system.dept.addChild')}
            </NButton>
          )}
          {hasTool('dept.update') && (
            <NButton size="small" onClick={() => modalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('dept.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.dept.deleteConfirm', { name: row.name }),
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
      <NButton v-if="hasTool('dept.create')" type="primary" @click="modalRef!.openModal('add')">
        <template #icon>
          <icon-park-outline-add-one />
        </template>
        {{ $t('system.dept.create') }}
      </NButton>
    </template>
    <template #header-extra>
      <NFlex>
        <NButton type="primary" secondary @click="getDepts">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          {{ $t('common.reload') }}
        </NButton>
      </NFlex>
    </template>
    <n-data-table
      :row-key="(row: Entity.Dept) => row.id"
      :columns="columns"
      :data="depts"
      :loading="loading"
      default-expand-all
      size="small"
      :scroll-x="1100"
    />
    <TableModal ref="modalRef" :depts="depts" @success="getDepts" />
  </n-card>
</template>
