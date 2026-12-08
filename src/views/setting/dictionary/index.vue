<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import CopyText from '@/components/custom/CopyText.vue'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteDictItem, deleteDictType, fetchDictItems, fetchDictTypes } from '@/service'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NPopconfirm, NSpace, NTag } from 'naive-ui'
import DictItemModal from './components/DictItemModal.vue'
import DictModal from './components/DictModal.vue'

const { hasTool } = usePermission()
const { label, invalidate, ensureLoaded } = useDict()
const { bool: typeLoading, setTrue: startTypeLoading, setFalse: endTypeLoading } = useBoolean(false)
const { bool: itemLoading, setTrue: startItemLoading, setFalse: endItemLoading } = useBoolean(false)

const typeModalRef = ref<InstanceType<typeof DictModal>>()
const itemModalRef = ref<InstanceType<typeof DictItemModal>>()

const dictTypes = ref<Entity.DictType[]>([])
const dictItems = ref<Entity.DictItem[]>([])
const selectedType = ref<Entity.DictType | null>(null)

onMounted(() => {
  getDictTypes()
})

async function getDictTypes() {
  startTypeLoading()
  try {
    const res = await fetchDictTypes()
    if (res.isSuccess) {
      dictTypes.value = res.data ?? []
      if (selectedType.value) {
        const current = dictTypes.value.find(item => item.id === selectedType.value!.id)
        selectedType.value = current ?? null
        if (!current)
          dictItems.value = []
      }
    }
  }
  finally {
    endTypeLoading()
  }
}

async function getDictItems(type: Entity.DictType) {
  startItemLoading()
  try {
    const res = await fetchDictItems(type.id)
    if (res.isSuccess)
      dictItems.value = res.data ?? []
  }
  finally {
    endItemLoading()
  }
}

function selectType(row: Entity.DictType) {
  selectedType.value = row
  getDictItems(row)
}

/** 字典变更后刷新全量字典缓存，保证其它页面读取到最新文案 */
function refreshDictCache() {
  invalidate()
  void ensureLoaded(true).catch(() => {})
}

function handleTypeSuccess() {
  getDictTypes()
  refreshDictCache()
}

function handleItemSuccess() {
  if (selectedType.value)
    getDictItems(selectedType.value)
  getDictTypes()
  refreshDictCache()
}

async function handleDeleteType(row: Entity.DictType) {
  const res = await deleteDictType(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.dict.deleteSuccess'))
    if (selectedType.value?.id === row.id) {
      selectedType.value = null
      dictItems.value = []
    }
    getDictTypes()
    refreshDictCache()
  }
}

async function handleDeleteItem(row: Entity.DictItem) {
  const res = await deleteDictItem(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.dict.deleteSuccess'))
    if (selectedType.value)
      getDictItems(selectedType.value)
    getDictTypes()
    refreshDictCache()
  }
}

function statusTag(status: 0 | 1) {
  return (
    <NTag type={status === 1 ? 'success' : 'default'}>
      {label('common_status', status, String(status))}
    </NTag>
  )
}

const typeColumns: DataTableColumns<Entity.DictType> = [
  {
    title: $t('system.dict.name'),
    key: 'name',
  },
  {
    title: $t('system.dict.code'),
    key: 'code',
    render: row => <CopyText value={row.code} />,
  },
  {
    title: $t('system.dict.itemCount'),
    key: 'itemCount',
    align: 'center',
    width: '5em',
    render: row => row.itemCount ?? 0,
  },
  {
    title: $t('system.dict.status'),
    key: 'status',
    align: 'center',
    width: '5em',
    render: row => statusTag(row.status),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '17em',
    render: (row) => {
      return (
        <NFlex justify="center">
          <NButton size="small" onClick={() => selectType(row)}>
            {$t('system.dict.viewItems')}
          </NButton>
          {hasTool('dict.type.update') && (
            <NButton size="small" onClick={() => typeModalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('dict.type.delete') && (
            <NPopconfirm onPositiveClick={() => handleDeleteType(row)}>
              {{
                default: () => $t('system.dict.deleteTypeConfirm', { name: row.name }),
                trigger: () => <NButton size="small" type="error">{$t('common.delete')}</NButton>,
              }}
            </NPopconfirm>
          )}
        </NFlex>
      )
    },
  },
]

const itemColumns: DataTableColumns<Entity.DictItem> = [
  {
    title: $t('system.dict.itemLabel'),
    key: 'label',
  },
  {
    title: $t('system.dict.itemValue'),
    key: 'value',
    render: row => <CopyText value={row.value} />,
  },
  {
    title: $t('system.dict.sort'),
    key: 'sort',
    align: 'center',
    width: '5em',
  },
  {
    title: $t('system.dict.status'),
    key: 'status',
    align: 'center',
    width: '5em',
    render: row => statusTag(row.status),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '12em',
    render: (row) => {
      return (
        <NSpace justify="center">
          {hasTool('dict.item.update') && (
            <NButton size="small" onClick={() => itemModalRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('dict.item.delete') && (
            <NPopconfirm onPositiveClick={() => handleDeleteItem(row)}>
              {{
                default: () => $t('system.dict.deleteItemConfirm', { label: row.label }),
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
  <NFlex class="items-stretch">
    <div class="basis-1/2">
      <n-card>
        <template #header>
          <NButton v-if="hasTool('dict.type.create')" type="primary" @click="typeModalRef!.openModal('add')">
            <template #icon>
              <icon-park-outline-add-one />
            </template>
            {{ $t('system.dict.createType') }}
          </NButton>
        </template>
        <template #header-extra>
          <NButton type="primary" secondary @click="getDictTypes">
            <template #icon>
              <icon-park-outline-refresh />
            </template>
            {{ $t('common.reload') }}
          </NButton>
        </template>
        <n-data-table
          :columns="typeColumns" :data="dictTypes" :loading="typeLoading" :pagination="false"
          :bordered="false"
        />
      </n-card>
    </div>
    <div class="flex-1">
      <n-card>
        <template #header>
          <NButton
            v-if="hasTool('dict.item.create')"
            type="primary" :disabled="!selectedType"
            @click="itemModalRef!.openModal('add')"
          >
            <template #icon>
              <icon-park-outline-add-one />
            </template>
            {{ $t('system.dict.createItem') }}
          </NButton>
        </template>
        <template #header-extra>
          <NFlex align="center">
            <n-text v-if="selectedType" depth="3">
              {{ selectedType.name }}（{{ selectedType.code }}）
            </n-text>
            <NButton
              type="primary" secondary :disabled="!selectedType"
              @click="selectedType && getDictItems(selectedType)"
            >
              <template #icon>
                <icon-park-outline-refresh />
              </template>
              {{ $t('common.reload') }}
            </NButton>
          </NFlex>
        </template>
        <n-data-table
          :columns="itemColumns" :data="dictItems" :loading="itemLoading" :pagination="false"
          :bordered="false"
        />
      </n-card>
    </div>

    <DictModal ref="typeModalRef" @success="handleTypeSuccess" />
    <DictItemModal
      ref="itemModalRef"
      :type-id="selectedType?.id"
      :type-name="selectedType?.name"
      @success="handleItemSuccess"
    />
  </NFlex>
</template>

<style scoped></style>
