<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import CopyText from '@/components/custom/CopyText.vue'
import { useBoolean, usePermission } from '@/hooks'
import { deleteFile, fetchFiles, fetchStorages, fetchStorageSettings } from '@/service'
import { formatDateTime } from '@/utils'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NPopconfirm, NSelect, NSpace, NTag } from 'naive-ui'
import StoragePanel from './components/StoragePanel.vue'

const { hasTool } = usePermission()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const files = ref<Entity.FileItem[]>([])
const storages = ref<Entity.StorageConnection[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')
const filterStorageId = ref<string | null>(null)
const uploadStorageId = ref<string | null>(null)
const maxUploadMb = ref<number | null>(null)
const activeTab = ref('files')

const storageOptions = computed(() => storages.value.map(storage => ({
  label: storage.name,
  value: storage.id,
})))

const sizeFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

onMounted(() => {
  getStorages()
  getStorageSettings()
  getFiles()
})

async function getStorages() {
  const res = await fetchStorages()
  if (res.isSuccess)
    storages.value = res.data ?? []
}

async function getStorageSettings() {
  const res = await fetchStorageSettings()
  if (res.isSuccess)
    maxUploadMb.value = res.data.maxUploadMb
}

async function getFiles() {
  startLoading()
  try {
    const res = await fetchFiles({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      storageId: filterStorageId.value ?? undefined,
    })
    if (res.isSuccess) {
      files.value = res.data.list ?? []
      total.value = res.data.total ?? 0
    }
  }
  finally {
    endLoading()
  }
}

function handleSearch() {
  page.value = 1
  getFiles()
}

function handleReset() {
  keyword.value = ''
  filterStorageId.value = null
  page.value = 1
  getFiles()
}

function changePage(nextPage: number, size: number) {
  page.value = nextPage
  pageSize.value = size
  getFiles()
}

function handleUploadFinished(files: Entity.FileItem[]) {
  if (!files.length)
    return
  window.$message.success($t('system.file.uploadedCount', { count: files.length }))
  page.value = 1
  getFiles()
}

function handleDownload(row: Entity.FileItem) {
  if (!row.url) {
    window.$message.warning($t('system.file.urlMissing'))
    return
  }
  window.open(row.url, '_blank', 'noopener')
}

async function handleDelete(row: Entity.FileItem) {
  const res = await deleteFile(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.file.deleteSuccess'))
    getFiles()
  }
}

function formatSize(size: number) {
  if (size < 1024)
    return `${sizeFormatter.format(size)} B`
  if (size < 1024 * 1024)
    return `${sizeFormatter.format(size / 1024)} KB`
  return `${sizeFormatter.format(size / 1024 / 1024)} MB`
}

const columns = computed<DataTableColumns<Entity.FileItem>>(() => [
  {
    title: $t('system.file.id'),
    key: 'id',
    width: '16em',
    render: row => <CopyText value={row.id} maxLength="14em" />,
  },
  {
    title: $t('system.file.name'),
    key: 'name',
    minWidth: 220,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.file.size'),
    key: 'size',
    width: '8em',
    align: 'right',
    render: row => formatSize(row.size),
  },
  {
    title: $t('system.file.mime'),
    key: 'mime',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: row => row.mime || '-',
  },
  {
    title: $t('system.file.storage'),
    key: 'storageName',
    minWidth: 140,
    ellipsis: { tooltip: true },
    render: row => (
      <NSpace align="center" size={4}>
        <span>{row.storageName}</span>
        <NTag size="small" type={row.driver === 's3' ? 'info' : 'default'}>
          {row.driver === 's3' ? 'S3' : 'Local'}
        </NTag>
      </NSpace>
    ),
  },
  {
    title: $t('system.file.dept'),
    key: 'deptName',
    minWidth: 130,
    ellipsis: { tooltip: true },
    render: row => row.deptName || '-',
  },
  {
    title: $t('system.file.uploader'),
    key: 'uploaderName',
    minWidth: 120,
    ellipsis: { tooltip: true },
    render: row => row.uploaderName || '-',
  },
  {
    title: $t('system.file.createdAt'),
    key: 'createdAt',
    width: '12em',
    align: 'center',
    render: row => formatDateTime(row.createdAt),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    width: '12em',
    align: 'center',
    render: (row) => {
      return (
        <NSpace justify="center">
          <NButton size="small" onClick={() => handleDownload(row)}>
            {$t('system.file.download')}
          </NButton>
          {hasTool('file.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.file.deleteConfirm', { name: row.name }),
                trigger: () => <NButton size="small" type="error">{$t('common.delete')}</NButton>,
              }}
            </NPopconfirm>
          )}
        </NSpace>
      )
    },
  },
])
</script>

<template>
  <n-tabs v-model:value="activeTab" type="line" animated>
    <n-tab-pane name="files" :tab="$t('system.file.filesTab')">
      <NSpace vertical>
        <n-card>
          <n-form label-placement="left" inline :show-feedback="false">
            <NFlex>
              <n-form-item :label="$t('system.file.name')">
                <n-input
                  v-model:value="keyword"
                  :placeholder="$t('system.file.searchPlaceholder')"
                  clearable
                  @keyup.enter="handleSearch"
                />
              </n-form-item>
              <n-form-item :label="$t('system.file.storage')">
                <NSelect
                  v-model:value="filterStorageId"
                  :options="storageOptions"
                  clearable
                  class="w-200px"
                  :placeholder="$t('system.file.allStorages')"
                />
              </n-form-item>
              <NFlex class="ml-auto">
                <NButton type="primary" @click="handleSearch">
                  <template #icon>
                    <icon-park-outline-search />
                  </template>
                  {{ $t('common.search') }}
                </NButton>
                <NButton strong secondary @click="handleReset">
                  <template #icon>
                    <icon-park-outline-redo />
                  </template>
                  {{ $t('common.reset') }}
                </NButton>
              </NFlex>
            </NFlex>
          </n-form>
        </n-card>

        <n-card>
          <template #header>
            <NFlex align="center" :size="12">
              <NSelect
                v-model:value="uploadStorageId"
                :options="storageOptions"
                clearable
                class="w-220px"
                :placeholder="$t('system.file.defaultStorage')"
              />
              <FileUpload
                v-if="hasTool('file.upload')"
                :storage-id="uploadStorageId"
                :max-size-mb="maxUploadMb"
                :show-file-list="false"
                @finished="handleUploadFinished"
              >
                <NButton type="primary">
                  <template #icon>
                    <icon-park-outline-upload />
                  </template>
                  {{ $t('system.file.batchUpload') }}
                </NButton>
              </FileUpload>
              <span v-if="maxUploadMb" class="text-3 text-gray-400">
                {{ $t('system.file.uploadLimit', { size: maxUploadMb }) }}
              </span>
            </NFlex>
          </template>
          <template #header-extra>
            <NButton type="primary" secondary @click="getFiles">
              <template #icon>
                <icon-park-outline-refresh />
              </template>
              {{ $t('common.reload') }}
            </NButton>
          </template>
          <NSpace vertical>
            <n-data-table
              :row-key="(row: Entity.FileItem) => row.id"
              :columns="columns"
              :data="files"
              :loading="loading"
              size="small"
              :scroll-x="1500"
            />
            <Pagination :count="total" @change="changePage" />
          </NSpace>
        </n-card>
      </NSpace>
    </n-tab-pane>

    <n-tab-pane name="storages" :tab="$t('system.file.storagesTab')">
      <StoragePanel @changed="getStorages" />
    </n-tab-pane>
  </n-tabs>
</template>
