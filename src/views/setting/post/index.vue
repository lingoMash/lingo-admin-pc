<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deletePost, fetchPosts } from '@/service'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NPopconfirm, NSpace, NTag } from 'naive-ui'
import TableModal from './components/TableModal.vue'

const { hasTool } = usePermission()
const { label } = useDict()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const posts = ref<Entity.Post[]>([])
const modalRef = ref<InstanceType<typeof TableModal>>()

onMounted(() => {
  getPosts()
})

async function getPosts() {
  startLoading()
  try {
    const res = await fetchPosts()
    if (res.isSuccess)
      posts.value = res.data ?? []
  }
  finally {
    endLoading()
  }
}

async function handleDelete(row: Entity.Post) {
  const res = await deletePost(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.post.deleteSuccess'))
    getPosts()
  }
}

const columns: DataTableColumns<Entity.Post> = [
  {
    title: $t('system.post.name'),
    key: 'name',
    minWidth: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.post.description'),
    key: 'description',
    minWidth: 280,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.post.sort'),
    key: 'sort',
    align: 'center',
    width: '6em',
  },
  {
    title: $t('system.post.status'),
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
    width: '13em',
    render: (row) => {
      return (
        <NSpace justify="center">
          {hasTool('post.update') && (
            <NButton size="small" onClick={() => modalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('post.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.post.deleteConfirm', { name: row.name }),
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
      <NButton v-if="hasTool('post.create')" type="primary" @click="modalRef!.openModal('add')">
        <template #icon>
          <icon-park-outline-add-one />
        </template>
        {{ $t('system.post.create') }}
      </NButton>
    </template>
    <template #header-extra>
      <NFlex>
        <NButton type="primary" secondary @click="getPosts">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          {{ $t('common.reload') }}
        </NButton>
      </NFlex>
    </template>
    <n-data-table
      :row-key="(row: Entity.Post) => row.id"
      :columns="columns"
      :data="posts"
      :loading="loading"
      size="small"
      :scroll-x="900"
    />
    <TableModal ref="modalRef" @success="getPosts" />
  </n-card>
</template>
