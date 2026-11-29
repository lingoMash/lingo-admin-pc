<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import type { OnlineUser } from '@/service'
import { useBoolean, usePermission } from '@/hooks'
import { fetchOnlineUsers, kickOnlineUser } from '@/service'
import { useAuthStore } from '@/store'
import { formatDateTime } from '@/utils/date'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NInput, NPagination, NPopconfirm, NSpace } from 'naive-ui'

const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { hasTool } = usePermission()
const authStore = useAuthStore()
/** 工具授权决定强退按钮可用性：菜单可见但未授权时保持只读 */
const canKick = computed(() => hasTool('online.kick'))

const listData = ref<OnlineUser[]>([])
const count = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')

onMounted(() => {
  getOnlineUsers()
})

async function getOnlineUsers() {
  startLoading()
  try {
    const res = await fetchOnlineUsers({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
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

function searchUsers() {
  page.value = 1
  getOnlineUsers()
}

function resetSearch() {
  keyword.value = ''
  page.value = 1
  getOnlineUsers()
}

function changePage(nextPage: number, size: number) {
  page.value = nextPage
  pageSize.value = size
  getOnlineUsers()
}

async function handleKick(row: OnlineUser) {
  const res = await kickOnlineUser(row.userId)
  if (res.isSuccess) {
    window.$message.success($t('online.kickSuccess', { count: res.data?.kickedConnections ?? 0 }))
    getOnlineUsers()
  }
}

const columns: DataTableColumns<OnlineUser> = [
  {
    title: $t('online.userName'),
    key: 'userName',
    width: 200,
    render: row => (
      <div class="user-cell">
        <span>{row.userName}</span>
        {row.nickname ? <span class="nickname">{row.nickname}</span> : null}
      </div>
    ),
  },
  {
    title: $t('online.connectionCount'),
    key: 'connectionCount',
    align: 'center',
    width: '8em',
  },
  {
    title: $t('online.ip'),
    key: 'ip',
    width: 150,
    render: row => row.ip || '-',
  },
  {
    title: $t('online.userAgent'),
    key: 'userAgent',
    ellipsis: { tooltip: true },
  },
  {
    title: $t('online.connectedAt'),
    key: 'connectedAt',
    width: 180,
    render: row => formatDateTime(row.connectedAt),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '10em',
    render: (row) => {
      if (!canKick.value)
        return '-'
      const isSelf = row.userId === authStore.userInfo?.id
      return (
        <NSpace justify="center">
          <NPopconfirm disabled={isSelf} onPositiveClick={() => handleKick(row)}>
            {{
              default: () => $t('online.kickConfirm', { name: row.userName }),
              trigger: () => (
                <NButton size="small" type="error" disabled={isSelf}>
                  {$t('online.kick')}
                </NButton>
              ),
            }}
          </NPopconfirm>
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
          v-model:value="keyword"
          clearable
          style="width: 220px"
          :placeholder="$t('online.searchPlaceholder')"
          @keyup.enter="searchUsers"
        />
        <NButton type="primary" @click="searchUsers">
          {{ $t('common.search') }}
        </NButton>
        <NButton secondary @click="resetSearch">
          {{ $t('common.reset') }}
        </NButton>
      </NFlex>
    </template>

    <template #header-extra>
      <NButton type="primary" secondary @click="getOnlineUsers">
        <template #icon>
          <icon-park-outline-refresh />
        </template>
        {{ $t('common.reload') }}
      </NButton>
    </template>

    <n-data-table
      :row-key="(row: OnlineUser) => row.userId"
      :columns="columns"
      :data="listData"
      :loading="loading"
      size="small"
      :scroll-x="1000"
    >
      <template #empty>
        {{ $t('online.empty') }}
      </template>
    </n-data-table>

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
.user-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nickname {
  font-size: 12px;
  opacity: 0.65;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
