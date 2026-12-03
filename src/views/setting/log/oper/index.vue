<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { usePagedList } from '@/hooks'
import { fetchOperLogs } from '@/service'
import { formatDateTime } from '@/utils/date'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NInput, NPagination, NTag } from 'naive-ui'

const searchModel = reactive({
  module: '',
  action: '',
})

const {
  loading,
  page,
  pageSize,
  total,
  list: listData,
  reload: getLogs,
  search: searchLogs,
  changePage,
} = usePagedList<Entity.OperLog, { module?: string, action?: string }>({
  fetcher: query => fetchOperLogs(query),
  filters: () => ({
    module: searchModel.module.trim() || undefined,
    action: searchModel.action.trim() || undefined,
  }),
})

function resetSearch() {
  searchModel.module = ''
  searchModel.action = ''
  searchLogs()
}

function paramsText(params: any) {
  if (params == null)
    return '-'
  try {
    return JSON.stringify(params)
  }
  catch {
    return String(params)
  }
}

const columns: DataTableColumns<Entity.OperLog> = [
  {
    title: $t('system.operLog.module'),
    key: 'module',
    width: '9em',
    render: row => <NTag type="info">{row.module}</NTag>,
  },
  {
    title: $t('system.operLog.action'),
    key: 'action',
    width: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.operLog.method'),
    key: 'method',
    width: '6em',
    render: row => row.method || '-',
  },
  {
    title: $t('system.operLog.path'),
    key: 'path',
    ellipsis: { tooltip: true },
    render: row => row.path || '-',
  },
  {
    title: $t('system.operLog.params'),
    key: 'params',
    ellipsis: { tooltip: true },
    render: row => paramsText(row.params),
  },
  {
    title: $t('system.operLog.result'),
    key: 'result',
    ellipsis: { tooltip: true },
    render: row => row.result || '-',
  },
  {
    title: $t('system.operLog.costMs'),
    key: 'costMs',
    align: 'center',
    width: '8em',
    render: row => (row.costMs ?? '-'),
  },
  {
    title: $t('system.operLog.operTime'),
    key: 'operTime',
    width: 180,
    render: row => formatDateTime(row.operTime),
  },
]
</script>

<template>
  <n-card>
    <template #header>
      <NFlex>
        <NInput
          v-model:value="searchModel.module"
          clearable
          style="width: 180px"
          :placeholder="$t('system.operLog.searchModule')"
          @keyup.enter="searchLogs"
        />
        <NInput
          v-model:value="searchModel.action"
          clearable
          style="width: 180px"
          :placeholder="$t('system.operLog.searchAction')"
          @keyup.enter="searchLogs"
        />
        <NButton type="primary" @click="searchLogs">
          {{ $t('common.search') }}
        </NButton>
        <NButton secondary @click="resetSearch">
          {{ $t('common.reset') }}
        </NButton>
      </NFlex>
    </template>

    <template #header-extra>
      <NButton type="primary" secondary @click="getLogs">
        <template #icon>
          <icon-park-outline-refresh />
        </template>
        {{ $t('common.reload') }}
      </NButton>
    </template>

    <n-data-table
      :row-key="(row: Entity.OperLog) => row.id"
      :columns="columns"
      :data="listData"
      :loading="loading"
      size="small"
      :scroll-x="1300"
    />

    <div v-if="total > 0" class="pager">
      <NPagination
        :page="page"
        :page-size="pageSize"
        :item-count="total"
        :page-sizes="[10, 20, 50]"
        show-size-picker
        @update:page="(value: number) => changePage(value, pageSize)"
        @update:page-size="(value: number) => changePage(1, value)"
      />
    </div>
  </n-card>
</template>

<style scoped>
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
