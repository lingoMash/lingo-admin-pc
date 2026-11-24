<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteConfig, fetchConfigPage, updateConfig } from '@/service'
import { formatDateTime } from '@/utils/date'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NInput, NPagination, NPopconfirm, NSelect, NSpace, NSwitch, NTag } from 'naive-ui'
import TableModal from './components/TableModal.vue'

const { hasTool } = usePermission()
const { label, options: dictOptions } = useDict()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const listData = ref<Entity.Config[]>([])
const count = ref(0)
const page = ref(1)
const pageSize = ref(10)
const searchModel = reactive<{ keyword: string, status: 0 | 1 | null }>({
  keyword: '',
  status: null,
})
const statusOptions = computed(() => dictOptions('common_status', true))

const modalRef = ref<InstanceType<typeof TableModal>>()

onMounted(() => {
  getConfigs()
})

async function getConfigs() {
  startLoading()
  try {
    const res = await fetchConfigPage({
      page: page.value,
      pageSize: pageSize.value,
      keyword: searchModel.keyword.trim() || undefined,
      status: searchModel.status ?? undefined,
    })
    if (res.isSuccess) {
      listData.value = res.data?.list ?? []
      count.value = res.data?.total ?? 0
    }
  }
  finally {
    endLoading()
  }
}

function searchConfigs() {
  page.value = 1
  getConfigs()
}

function resetSearch() {
  searchModel.keyword = ''
  searchModel.status = null
  page.value = 1
  getConfigs()
}

function changePage(nextPage: number, size: number) {
  page.value = nextPage
  pageSize.value = size
  getConfigs()
}

async function handleUpdateStatus(value: 0 | 1, row: Entity.Config) {
  const previous = row.status
  row.status = value
  const res = await updateConfig(row.id, {
    name: row.name,
    value: row.value,
    remark: row.remark,
    status: value,
  })
  if (!res.isSuccess) {
    row.status = previous
    return
  }
  window.$message.success($t('system.config.statusSuccess'))
}

async function handleDelete(row: Entity.Config) {
  const res = await deleteConfig(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.config.deleteSuccess'))
    getConfigs()
  }
}

const columns: DataTableColumns<Entity.Config> = [
  {
    title: $t('system.config.key'),
    key: 'key',
    minWidth: 220,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.config.name'),
    key: 'name',
    minWidth: 160,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.config.value'),
    key: 'value',
    minWidth: 260,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.config.remark'),
    key: 'remark',
    minWidth: 180,
    ellipsis: { tooltip: true },
    render: row => row.remark || '-',
  },
  {
    title: $t('system.config.status'),
    key: 'status',
    align: 'center',
    width: '8em',
    render: (row) => {
      if (!hasTool('config.update'))
        return <NTag type={row.status === 1 ? 'success' : 'default'}>{label('common_status', row.status, String(row.status))}</NTag>
      return (
        <NSwitch
          value={row.status}
          checked-value={1}
          unchecked-value={0}
          onUpdateValue={(value: 0 | 1) => handleUpdateStatus(value, row)}
        >
          {{
            checked: () => label('common_status', 1, '启用'),
            unchecked: () => label('common_status', 0, '禁用'),
          }}
        </NSwitch>
      )
    },
  },
  {
    title: $t('system.config.updatedAt'),
    key: 'updatedAt',
    width: 180,
    render: row => formatDateTime(row.updatedAt),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '13em',
    render: (row) => {
      return (
        <NSpace justify="center">
          {hasTool('config.update') && (
            <NButton size="small" onClick={() => modalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('config.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.config.deleteConfirm', { name: row.name }),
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
      <NFlex>
        <NInput
          v-model:value="searchModel.keyword"
          clearable
          style="width: 220px"
          :placeholder="$t('system.config.searchKeyword')"
          @keyup.enter="searchConfigs"
        />
        <NSelect
          v-model:value="searchModel.status"
          :options="statusOptions"
          clearable
          class="w-150px"
          :placeholder="$t('common.selectPlaceholder')"
        />
        <NButton type="primary" @click="searchConfigs">
          {{ $t('common.search') }}
        </NButton>
        <NButton secondary @click="resetSearch">
          {{ $t('common.reset') }}
        </NButton>
      </NFlex>
    </template>

    <template #header-extra>
      <NFlex>
        <NButton v-if="hasTool('config.create')" type="primary" @click="modalRef!.openModal('add')">
          <template #icon>
            <icon-park-outline-add-one />
          </template>
          {{ $t('system.config.create') }}
        </NButton>
        <NButton type="primary" secondary @click="getConfigs">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          {{ $t('common.reload') }}
        </NButton>
      </NFlex>
    </template>

    <n-data-table
      :row-key="(row: Entity.Config) => row.id"
      :columns="columns"
      :data="listData"
      :loading="loading"
      size="small"
      :scroll-x="1200"
    />

    <div v-if="count > 0" class="pager">
      <NPagination
        :page="page"
        :page-size="pageSize"
        :item-count="count"
        :page-sizes="[10, 20, 50]"
        show-size-picker
        @update:page="(value: number) => changePage(value, pageSize)"
        @update:page-size="(value: number) => changePage(1, value)"
      />
    </div>

    <TableModal ref="modalRef" @success="getConfigs" />
  </n-card>
</template>

<style scoped>
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
