<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, useDict, usePermission } from '@/hooks'
import {
  deletePrompt,
  fetchPrompt,
  fetchPrompts,
  setDefaultPrompt,
  updatePromptStatus,
} from '@/service'
import { formatDateTime } from '@/utils/date'
import { $t } from '@/utils/i18n'
import { NButton, NFlex, NInput, NPopconfirm, NSelect, NSpace, NSwitch, NTag } from 'naive-ui'
import EvalDrawer from './components/EvalDrawer.vue'
import EditorModal from './components/EditorModal.vue'
import PreviewModal from './components/PreviewModal.vue'
import ReleaseModal from './components/ReleaseModal.vue'
import VersionDrawer from './components/VersionDrawer.vue'

const { hasTool } = usePermission()
const { label, options: dictOptions } = useDict()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const prompts = ref<Entity.PromptSummary[]>([])
const searchModel = reactive<{ keyword: string, status: 0 | 1 | null }>({
  keyword: '',
  status: null,
})
const statusOptions = computed(() => dictOptions('common_status', true))

const editorRef = ref<InstanceType<typeof EditorModal>>()
const previewRef = ref<InstanceType<typeof PreviewModal>>()
const versionRef = ref<InstanceType<typeof VersionDrawer>>()
const evalRef = ref<InstanceType<typeof EvalDrawer>>()
const releaseRef = ref<InstanceType<typeof ReleaseModal>>()

onMounted(() => {
  getPrompts()
})

async function getPrompts() {
  startLoading()
  try {
    const res = await fetchPrompts({
      keyword: searchModel.keyword.trim() || undefined,
      status: searchModel.status ?? undefined,
    })
    if (res.isSuccess)
      prompts.value = res.data ?? []
  }
  finally {
    endLoading()
  }
}

function resetSearch() {
  searchModel.keyword = ''
  searchModel.status = null
  getPrompts()
}

async function handlePreview(row: Entity.PromptSummary) {
  const res = await fetchPrompt(row.id)
  if (!res.isSuccess || !res.data)
    return
  previewRef.value?.open({
    name: res.data.name,
    systemContent: res.data.systemContent,
    userContent: res.data.userContent,
    customVariables: res.data.customVariables,
    outputSchema: res.data.outputSchema,
    toolMode: res.data.toolMode,
  }, res.data.name)
}

async function handleSetDefault(row: Entity.PromptSummary) {
  const res = await setDefaultPrompt(row.id)
  if (!res.isSuccess)
    return
  const warnings = res.data?.warnings ?? []
  if (warnings.length > 0)
    window.$notification.warning({ title: $t('system.prompt.setDefaultSuccess'), content: warnings.join('；') })
  else
    window.$message.success($t('system.prompt.setDefaultSuccess'))
  getPrompts()
}

async function handleStatus(value: 0 | 1, row: Entity.PromptSummary) {
  const previous = row.status
  row.status = value
  const res = await updatePromptStatus(row.id, value)
  if (!res.isSuccess) {
    row.status = previous
    return
  }
  window.$message.success($t('system.prompt.statusSuccess'))
  getPrompts()
}

async function handleDelete(row: Entity.PromptSummary) {
  const res = await deletePrompt(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.prompt.deleteSuccess'))
    getPrompts()
  }
}

const columns: DataTableColumns<Entity.PromptSummary> = [
  {
    title: $t('system.prompt.name'),
    key: 'name',
    minWidth: 180,
    fixed: 'left',
    render: (row) => {
      return (
        <NFlex align="center" size={6}>
          <span>{row.name}</span>
          {row.isDefault && <NTag type="success" size="small">{$t('system.prompt.default')}</NTag>}
          {row.hasOutputSchema && <NTag type="info" size="small">{$t('system.prompt.contractTag')}</NTag>}
        </NFlex>
      )
    },
  },
  {
    title: $t('system.prompt.code'),
    key: 'code',
    minWidth: 140,
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.prompt.systemContent'),
    key: 'systemSummary',
    minWidth: 260,
    ellipsis: { tooltip: true },
    render: row => row.systemSummary || '-',
  },
  {
    title: $t('system.prompt.userContent'),
    key: 'userSummary',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row => row.userSummary || '-',
  },
  {
    title: $t('system.prompt.version'),
    key: 'versionNo',
    align: 'center',
    width: '13em',
    render: (row) => {
      const releasing = row.releaseVersionNo != null && row.releasePercent > 0
      return (
        <NFlex align="center" size={4} justify="center">
          <span>{`v${row.versionNo}`}</span>
          {releasing && (
            <NTag type="warning" size="small">
              {`${$t('system.prompt.release')} v${row.releaseVersionNo} ${row.releasePercent}%`}
            </NTag>
          )}
        </NFlex>
      )
    },
  },
  {
    title: $t('system.prompt.status'),
    key: 'status',
    align: 'center',
    width: '7em',
    render: (row) => {
      if (!hasTool('prompt.status'))
        return <NTag type={row.status === 1 ? 'success' : 'default'}>{label('common_status', row.status, String(row.status))}</NTag>
      return (
        <NSwitch
          value={row.status}
          checked-value={1}
          unchecked-value={0}
          onUpdateValue={(value: 0 | 1) => handleStatus(value, row)}
        />
      )
    },
  },
  {
    title: $t('system.prompt.updatedAt'),
    key: 'updatedAt',
    width: 170,
    render: row => formatDateTime(row.updatedAt),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '34em',
    render: (row) => {
      return (
        <NSpace justify="center">
          {hasTool('prompt.update') && (
            <NButton size="small" onClick={() => editorRef.value!.openModal('edit', row)}>
              {$t('common.edit')}
            </NButton>
          )}
          {hasTool('prompt.preview') && (
            <NButton size="small" onClick={() => handlePreview(row)}>
              {$t('system.prompt.preview')}
            </NButton>
          )}
          {hasTool('prompt.get') && (
            <NButton size="small" onClick={() => versionRef.value!.open(row.id, row.name)}>
              {$t('system.prompt.versions')}
            </NButton>
          )}
          {hasTool('prompt.eval') && (
            <NButton size="small" onClick={() => evalRef.value!.open(row.id, row.name)}>
              {$t('system.prompt.eval')}
            </NButton>
          )}
          {hasTool('prompt.release') && (row.isDefault || !!row.postId) && (
            <NButton size="small" type="warning" secondary onClick={() => releaseRef.value!.open(row.id, row.name)}>
              {$t('system.prompt.release')}
            </NButton>
          )}
          {hasTool('prompt.default') && !row.isDefault && row.status === 1 && (
            <NPopconfirm onPositiveClick={() => handleSetDefault(row)}>
              {{
                default: () => $t('system.prompt.setDefaultConfirm', { name: row.name }),
                trigger: () => <NButton size="small" type="primary" secondary>{$t('system.prompt.setDefault')}</NButton>,
              }}
            </NPopconfirm>
          )}
          {hasTool('prompt.delete') && (
            <NPopconfirm onPositiveClick={() => handleDelete(row)}>
              {{
                default: () => $t('system.prompt.deleteConfirm', { name: row.name }),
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
          :placeholder="$t('system.prompt.searchKeyword')"
          clearable
          style="width: 220px"
          @keyup.enter="getPrompts"
        />
        <NSelect
          v-model:value="searchModel.status"
          :options="statusOptions"
          :placeholder="$t('system.prompt.statusAll')"
          clearable
          class="w-150px"
        />
        <NButton type="primary" @click="getPrompts">
          <template #icon>
            <icon-park-outline-search />
          </template>
          {{ $t('system.prompt.search') }}
        </NButton>
        <NButton secondary @click="resetSearch">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          {{ $t('system.prompt.reset') }}
        </NButton>
      </NFlex>
    </template>
    <template #header-extra>
      <NFlex>
        <NButton v-if="hasTool('prompt.create')" type="primary" @click="editorRef!.openModal('add')">
          <template #icon>
            <icon-park-outline-add-one />
          </template>
          {{ $t('system.prompt.create') }}
        </NButton>
      </NFlex>
    </template>
    <n-data-table
      :row-key="(row: Entity.PromptSummary) => row.id"
      :columns="columns"
      :data="prompts"
      :loading="loading"
      size="small"
      :scroll-x="1700"
    />
    <EditorModal ref="editorRef" @success="getPrompts" />
    <PreviewModal ref="previewRef" />
    <ReleaseModal ref="releaseRef" @success="getPrompts" />
    <VersionDrawer ref="versionRef" @success="getPrompts" />
    <EvalDrawer ref="evalRef" />
  </n-card>
</template>
