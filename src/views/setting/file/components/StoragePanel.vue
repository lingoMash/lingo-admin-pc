<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, usePermission } from '@/hooks'
import {
  deleteStorage,
  fetchStorages,
  fetchStorageSettings,
  setDefaultStorage,
  testStorage,
  updateStorageSettings,
} from '@/service'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NInputNumber, NPopconfirm, NSpace, NTag } from 'naive-ui'
import StorageModal from './StorageModal.vue'

const emit = defineEmits<{
  changed: []
}>()

const { hasTool } = usePermission()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { bool: savingSettings, setTrue: startSavingSettings, setFalse: endSavingSettings } = useBoolean(false)

const storages = ref<Entity.StorageConnection[]>([])
const modalRef = ref<InstanceType<typeof StorageModal>>()
const testingId = ref<string>()
const maxUploadMb = ref<number | null>(null)

onMounted(() => {
  getStorages()
  getSettings()
})

async function getStorages() {
  startLoading()
  try {
    const res = await fetchStorages()
    if (res.isSuccess)
      storages.value = res.data ?? []
  }
  finally {
    endLoading()
  }
}

async function getSettings() {
  const res = await fetchStorageSettings()
  if (res.isSuccess)
    maxUploadMb.value = res.data.maxUploadMb
}

async function saveSettings() {
  if (!maxUploadMb.value) {
    window.$message.warning($t('system.storage.settingsInvalid'))
    return
  }
  startSavingSettings()
  try {
    const res = await updateStorageSettings(maxUploadMb.value)
    if (res.isSuccess) {
      maxUploadMb.value = res.data.maxUploadMb
      window.$message.success($t('system.storage.settingsSaved'))
    }
  }
  finally {
    endSavingSettings()
  }
}

function refresh() {
  getStorages()
  emit('changed')
}

async function handleSetDefault(row: Entity.StorageConnection) {
  const res = await setDefaultStorage(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.storage.setDefaultSuccess'))
    refresh()
  }
}

async function handleTest(row: Entity.StorageConnection) {
  testingId.value = row.id
  try {
    const res = await testStorage(row.id)
    if (res.isSuccess)
      window.$message.success($t('system.storage.testSuccess'))
  }
  finally {
    testingId.value = undefined
  }
}

async function handleDelete(row: Entity.StorageConnection) {
  const res = await deleteStorage(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.storage.deleteSuccess'))
    refresh()
  }
}

function targetOf(row: Entity.StorageConnection) {
  if (row.driver === 'local')
    return row.rootPath || '-'
  const bucket = row.bucket || '-'
  return row.endpoint ? `${bucket} @ ${row.endpoint}` : bucket
}

const columns = computed<DataTableColumns<Entity.StorageConnection>>(() => [
  {
    title: $t('system.storage.name'),
    key: 'name',
    minWidth: 180,
    render: row => (
      <NSpace align="center" size={6}>
        <span>{row.name}</span>
        {row.isDefault && (
          <NTag size="small" type="success">
            {$t('system.storage.defaultTag')}
          </NTag>
        )}
      </NSpace>
    ),
  },
  {
    title: $t('system.storage.driver'),
    key: 'driver',
    width: '12em',
    align: 'center',
    render: row => (
      <NTag size="small" type={row.driver === 's3' ? 'info' : 'default'}>
        {row.driver === 's3' ? $t('system.storage.driverS3') : $t('system.storage.driverLocal')}
      </NTag>
    ),
  },
  {
    title: $t('system.storage.target'),
    key: 'target',
    minWidth: 260,
    ellipsis: { tooltip: true },
    render: row => targetOf(row),
  },
  {
    title: $t('system.storage.accessKey'),
    key: 'accessKey',
    minWidth: 140,
    ellipsis: { tooltip: true },
    render: row => row.accessKey || '-',
  },
  {
    title: $t('system.storage.status'),
    key: 'status',
    width: '7em',
    align: 'center',
    render: row => (
      <NTag size="small" type={row.status === 1 ? 'success' : 'default'}>
        {row.status === 1 ? $t('system.storage.enabled') : $t('system.storage.disabled')}
      </NTag>
    ),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    width: '20em',
    align: 'center',
    render: (row) => {
      return (
        <NSpace justify="center">
          {hasTool('storage.update') && (
            <NButton size="small" onClick={() => modalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('storage.test') && (
            <NButton
              size="small"
              loading={testingId.value === row.id}
              onClick={() => handleTest(row)}
            >
              {$t('system.storage.test')}
            </NButton>
          )}
          {hasTool('storage.set_default') && !row.isDefault && (
            <NPopconfirm onPositiveClick={() => handleSetDefault(row)}>
              {{
                default: () => $t('system.storage.setDefaultConfirm', { name: row.name }),
                trigger: () => <NButton size="small" type="primary" secondary>{$t('system.storage.setDefault')}</NButton>,
              }}
            </NPopconfirm>
          )}
          {hasTool('storage.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.storage.deleteConfirm', { name: row.name }),
                trigger: () => (
                  <NButton size="small" type="error" disabled={row.isDefault}>
                    {$t('common.delete')}
                  </NButton>
                ),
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
  <n-card>
    <template #header>
      <NFlex align="center" :size="12">
        <NButton v-if="hasTool('storage.create')" type="primary" @click="modalRef!.openModal('add')">
          <template #icon>
            <icon-park-outline-add-one />
          </template>
          {{ $t('system.storage.create') }}
        </NButton>
        <span class="text-3 text-gray-400">{{ $t('system.storage.tip') }}</span>
      </NFlex>
    </template>
    <template #header-extra>
      <NButton type="primary" secondary @click="getStorages">
        <template #icon>
          <icon-park-outline-refresh />
        </template>
        {{ $t('common.reload') }}
      </NButton>
    </template>
    <NFlex align="center" :size="12" class="mb-12px">
      <span class="text-3">{{ $t('system.storage.maxUploadMb') }}</span>
      <NInputNumber
        v-model:value="maxUploadMb"
        :min="1"
        :max="1024"
        class="w-180px"
        :disabled="!hasTool('storage.settings.update')"
      >
        <template #suffix>
          MB
        </template>
      </NInputNumber>
      <NButton
        v-if="hasTool('storage.settings.update')"
        type="primary"
        secondary
        :loading="savingSettings"
        @click="saveSettings"
      >
        {{ $t('common.save') }}
      </NButton>
      <span class="text-3 text-gray-400">{{ $t('system.storage.maxUploadMbTip') }}</span>
    </NFlex>
    <n-data-table
      :row-key="(row: Entity.StorageConnection) => row.id"
      :columns="columns"
      :data="storages"
      :loading="loading"
      size="small"
      :scroll-x="1100"
    />
    <StorageModal ref="modalRef" @success="refresh" />
  </n-card>
</template>
