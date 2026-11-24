<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean } from '@/hooks'
import { fetchLoginLogs } from '@/service'
import { formatDateTime } from '@/utils/date'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NInput, NPagination, NSelect, NTag } from 'naive-ui'

const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const listData = ref<Entity.LoginLog[]>([])
const count = ref(0)
const page = ref(1)
const pageSize = ref(10)
const searchModel = reactive<{
  userName: string
  status: 0 | 1 | null
}>({
  userName: '',
  status: null,
})

const statusOptions = computed(() => [
  { label: $t('system.loginLog.statusSuccess'), value: 1 },
  { label: $t('system.loginLog.statusFailed'), value: 0 },
])

onMounted(() => {
  getLogs()
})

async function getLogs() {
  startLoading()
  try {
    const res = await fetchLoginLogs({
      page: page.value,
      pageSize: pageSize.value,
      userName: searchModel.userName.trim() || undefined,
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

function searchLogs() {
  page.value = 1
  getLogs()
}

function resetSearch() {
  searchModel.userName = ''
  searchModel.status = null
  page.value = 1
  getLogs()
}

function changePage(nextPage: number, size: number) {
  page.value = nextPage
  pageSize.value = size
  getLogs()
}

const columns: DataTableColumns<Entity.LoginLog> = [
  {
    title: $t('system.loginLog.userName'),
    key: 'userName',
    width: 160,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.loginLog.ip'),
    key: 'ip',
    width: 140,
    render: row => row.ip || '-',
  },
  {
    title: $t('system.loginLog.userAgent'),
    key: 'userAgent',
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.loginLog.status'),
    key: 'status',
    align: 'center',
    width: '7em',
    render: row => (
      <NTag type={row.status === 1 ? 'success' : 'error'}>
        {row.status === 1 ? $t('system.loginLog.statusSuccess') : $t('system.loginLog.statusFailed')}
      </NTag>
    ),
  },
  {
    title: $t('system.loginLog.message'),
    key: 'message',
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.loginLog.loginTime'),
    key: 'loginTime',
    width: 180,
    render: row => formatDateTime(row.loginTime),
  },
]
</script>

<template>
  <n-card>
    <template #header>
      <NFlex>
        <NInput
          v-model:value="searchModel.userName"
          clearable
          style="width: 220px"
          :placeholder="$t('system.loginLog.searchUserName')"
          @keyup.enter="searchLogs"
        />
        <NSelect
          v-model:value="searchModel.status"
          clearable
          style="width: 160px"
          :options="statusOptions"
          :placeholder="$t('system.loginLog.status')"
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
      :row-key="(row: Entity.LoginLog) => row.id"
      :columns="columns"
      :data="listData"
      :loading="loading"
      size="small"
      :scroll-x="1100"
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
  </n-card>
</template>

<style scoped>
.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
