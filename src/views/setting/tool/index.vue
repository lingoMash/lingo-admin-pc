<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import { useBoolean, useDict, usePermission } from '@/hooks'
import { deleteTool, fetchToolDetail, fetchToolPage, testTool, updateToolStatus } from '@/service'
import { $t } from '@/utils/i18n'
import {
  NButton,
  NCode,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NFlex,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
} from 'naive-ui'
import { renderProCopyableText } from 'pro-naive-ui'
import ModelTestModal from './components/ModelTestModal.vue'

const { hasPermission, hasTool } = usePermission()
const { label, options: dictOptions } = useDict()
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const groups = ref<Entity.ToolModuleGroup[]>([])
const totalModules = ref(0)
const modelTestVisible = ref(false)
const page = ref(1)
const pageSize = ref(10)
const searchModel = reactive<{
  name: string
  exposure: string | null
  status: 'all' | 'registered' | 'disabled'
}>({
  name: '',
  exposure: null,
  status: 'all',
})

const exposureOptions = computed(() => [
  { label: $t('system.tool.exposureLlm'), value: 'llm' },
  { label: $t('system.tool.exposureApi'), value: 'api' },
  { label: $t('system.tool.exposureBoth'), value: 'both' },
])

const statusOptions = computed(() => [
  { label: $t('system.tool.statusAll'), value: 'all' },
  ...dictOptions('tool_status'),
])

onMounted(() => {
  getTools()
})

async function getTools() {
  startLoading()
  try {
    const res = await fetchToolPage({
      name: searchModel.name.trim() || undefined,
      exposure: searchModel.exposure ?? undefined,
      status: searchModel.status,
      page: page.value,
      pageSize: pageSize.value,
    })
    if (res.isSuccess) {
      groups.value = res.data?.list ?? []
      totalModules.value = res.data?.total ?? 0
    }
  }
  finally {
    endLoading()
  }
}

function searchTools() {
  page.value = 1
  getTools()
}

function resetSearch() {
  searchModel.name = ''
  searchModel.exposure = null
  searchModel.status = 'all'
  page.value = 1
  getTools()
}

function changePage(nextPage: number, size: number) {
  page.value = nextPage
  pageSize.value = size
  getTools()
}

/** 功能模块中文名：未配置时回退为工具名前缀 */
function moduleLabel(module: string) {
  const key = `system.tool.modules.${module}`
  const text = $t(key)
  return text === key ? module : text
}

const exposureTagType: Record<string, NaiveUI.ThemeColor> = {
  llm: 'info',
  api: 'warning',
  both: 'success',
}

function exposureLabel(value: string) {
  const map: Record<string, string> = {
    llm: $t('system.tool.exposureLlm'),
    api: $t('system.tool.exposureApi'),
    both: $t('system.tool.exposureBoth'),
  }
  return map[value] ?? value
}

async function handleToggleStatus(row: Entity.Tool) {
  const next = row.status === 'registered' ? 'disabled' : 'registered'
  const res = await updateToolStatus(row.id, next)
  if (res.isSuccess) {
    window.$message.success($t('system.tool.statusSuccess'))
    getTools()
  }
}

async function handleDelete(row: Entity.Tool) {
  const res = await deleteTool(row.id)
  if (res.isSuccess) {
    window.$message.success($t('system.tool.deleteSuccess'))
    getTools()
  }
}

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<Entity.Tool | null>(null)

async function openDetail(row: Entity.Tool) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  try {
    const res = await fetchToolDetail(row.id)
    if (res.isSuccess)
      detail.value = res.data ?? null
  }
  finally {
    detailLoading.value = false
  }
}

function schemaText(value: any) {
  return value ? JSON.stringify(value, null, 2) : '-'
}

const testVisible = ref(false)
const testLoading = ref(false)
const testRow = ref<Entity.Tool | null>(null)
const testParams = ref('{}')
const testResult = ref('')

function openTest(row: Entity.Tool) {
  testRow.value = row
  testParams.value = '{}'
  testResult.value = ''
  testVisible.value = true
}

async function runTest() {
  let params: Record<string, any>
  try {
    params = JSON.parse(testParams.value || '{}')
  }
  catch {
    window.$message.error($t('system.tool.testInvalidJson'))
    return
  }
  if (!testRow.value)
    return

  testLoading.value = true
  try {
    const res = await testTool(testRow.value.id, params)
    if (res.isSuccess)
      testResult.value = JSON.stringify(res.data, null, 2)
  }
  finally {
    testLoading.value = false
  }
}

const columns: DataTableColumns<Entity.Tool> = [
  {
    title: $t('system.tool.name'),
    key: 'name',
    width: 220,
    render: row => renderProCopyableText(row.name),
  },
  {
    title: $t('system.tool.description'),
    key: 'description',
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.tool.exposure'),
    key: 'exposure',
    align: 'center',
    width: '8em',
    render: row => <NTag type={exposureTagType[row.exposure] ?? 'default'}>{exposureLabel(row.exposure)}</NTag>,
  },
  {
    title: $t('system.tool.status'),
    key: 'status',
    align: 'center',
    width: '7em',
    render: row => (
      <NTag type={row.status === 'registered' ? 'success' : 'default'}>
        {label('tool_status', row.status, row.status)}
      </NTag>
    ),
  },
  {
    title: $t('system.tool.source'),
    key: 'source',
    align: 'center',
    width: '7em',
    render: row => label('tool_source', row.source, row.source ?? '-'),
  },
  {
    title: $t('system.tool.version'),
    key: 'version',
    align: 'center',
    width: '6em',
    render: row => row.version ?? '-',
  },
  {
    title: $t('system.tool.superOnly'),
    key: 'superOnly',
    align: 'center',
    width: '7em',
    render: row => (row.superOnly ? <NTag type="error">{ $t('system.tool.superOnly') }</NTag> : '-'),
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    align: 'center',
    width: '22em',
    render: (row) => {
      return (
        <NSpace justify="center">
          <NButton size="small" onClick={() => openDetail(row)}>
            { $t('system.tool.detail') }
          </NButton>
          {hasTool('tool.test') && (
            <NButton size="small" onClick={() => openTest(row)}>
              { $t('system.tool.test') }
            </NButton>
          )}
          {hasTool('tool.status') && (
            <NPopconfirm onPositiveClick={() => handleToggleStatus(row)}>
              {{
                default: () => $t('system.tool.statusConfirm'),
                trigger: () => (
                  <NButton size="small" type={row.status === 'registered' ? 'warning' : 'primary'}>
                    {row.status === 'registered' ? $t('system.tool.disable') : $t('system.tool.enable')}
                  </NButton>
                ),
              }}
            </NPopconfirm>
          )}
          {hasTool('tool.delete') && (
            <NPopconfirm
              disabled={row.status !== 'disabled'}
              onPositiveClick={() => handleDelete(row)}
            >
              {{
                default: () => $t('system.tool.deleteConfirm', { name: row.name }),
                trigger: () => (
                  <NButton size="small" type="error" disabled={row.status !== 'disabled'}>
                    { $t('common.delete') }
                  </NButton>
                ),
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
          v-model:value="searchModel.name"
          clearable
          style="width: 220px"
          :placeholder="$t('system.tool.searchName')"
          @keyup.enter="searchTools"
        />
        <NSelect
          v-model:value="searchModel.exposure"
          clearable
          style="width: 160px"
          :options="exposureOptions"
          :placeholder="$t('system.tool.exposure')"
        />
        <NSelect
          v-model:value="searchModel.status"
          style="width: 160px"
          :options="statusOptions"
        />
        <NButton type="primary" @click="searchTools">
          {{ $t('common.search') }}
        </NButton>
        <NButton secondary @click="resetSearch">
          {{ $t('common.reset') }}
        </NButton>
      </NFlex>
    </template>

    <template #header-extra>
      <NFlex :size="8">
        <NButton v-if="hasPermission('super')" secondary @click="modelTestVisible = true">
          {{ $t('system.llm.test') }}
        </NButton>
        <NButton type="primary" secondary @click="getTools">
          <template #icon>
            <icon-park-outline-refresh />
          </template>
          {{ $t('common.reload') }}
        </NButton>
      </NFlex>
    </template>

    <div class="tool-groups">
      <section v-for="group in groups" :key="group.module" class="module-group">
        <div class="module-header">
          <span class="module-title">{{ moduleLabel(group.module) }}</span>
          <span class="module-name">{{ group.module }}</span>
          <NTag size="small" type="info" round>
            {{ group.tools.length }}
          </NTag>
        </div>
        <n-data-table
          :row-key="(row: Entity.Tool) => row.id"
          :columns="columns"
          :data="group.tools"
          :loading="loading"
          size="small"
          :scroll-x="1200"
        />
      </section>
      <NEmpty v-if="!loading && groups.length === 0" :description="$t('system.tool.empty')" />
    </div>

    <div v-if="totalModules > 0" class="pager">
      <span class="pager-tip">
        {{ $t('system.tool.moduleTotal', { total: totalModules }) }}
      </span>
      <NPagination
        :page="page"
        :page-size="pageSize"
        :item-count="totalModules"
        :page-sizes="[10, 20, 50]"
        show-size-picker
        @update:page="(value: number) => changePage(value, pageSize)"
        @update:page-size="(value: number) => changePage(1, value)"
      />
    </div>

    <NModal
      v-model:show="detailVisible"
      preset="card"
      style="width: 760px"
      :title="$t('system.tool.detailTitle')"
    >
      <NSpin :show="detailLoading">
        <template v-if="detail">
          <NDescriptions :column="2" bordered size="small" label-placement="left">
            <NDescriptionsItem :label="$t('system.tool.name')">
              {{ detail.name }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('system.tool.exposure')">
              {{ exposureLabel(detail.exposure) }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('system.tool.status')">
              {{ label('tool_status', detail.status, detail.status) }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('system.tool.source')">
              {{ label('tool_source', detail.source, detail.source ?? '-') }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('system.tool.version')">
              {{ detail.version ?? '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('system.tool.superOnly')">
              {{ detail.superOnly ? $t('system.tool.superOnly') : '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="$t('system.tool.description')" :span="2">
              {{ detail.description }}
            </NDescriptionsItem>
          </NDescriptions>

          <div class="schema-title">
            {{ $t('system.tool.schemaInput') }}
          </div>
          <NCode :code="schemaText(detail.inputSchema)" language="json" word-wrap class="schema-code" />

          <div class="schema-title">
            {{ $t('system.tool.schemaOutput') }}
          </div>
          <NCode :code="schemaText(detail.outputSchema)" language="json" word-wrap class="schema-code" />
        </template>
      </NSpin>
    </NModal>

    <NModal
      v-model:show="testVisible"
      preset="card"
      style="width: 640px"
      :title="`${$t('system.tool.testTitle')} — ${testRow?.name ?? ''}`"
    >
      <n-form label-placement="top">
        <n-form-item :label="$t('system.tool.testParams')">
          <NInput
            v-model:value="testParams"
            type="textarea"
            :autosize="{ minRows: 6, maxRows: 12 }"
            placeholder="{}"
          />
        </n-form-item>
        <n-form-item :label="$t('system.tool.testResult')">
          <NInput
            v-model:value="testResult"
            type="textarea"
            readonly
            :autosize="{ minRows: 6, maxRows: 12 }"
            :placeholder="$t('system.tool.testResultPlaceholder')"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <NFlex justify="end">
          <NButton @click="testVisible = false">
            {{ $t('common.close') }}
          </NButton>
          <NButton type="primary" :loading="testLoading" @click="runTest">
            {{ $t('system.tool.testRun') }}
          </NButton>
        </NFlex>
      </template>
    </NModal>

    <ModelTestModal v-model:show="modelTestVisible" />
  </n-card>
</template>

<style scoped>
.tool-groups {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.module-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.module-title {
  font-size: 15px;
  font-weight: 600;
}

.module-name {
  color: #999;
  font-size: 12px;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 16px;
}

.pager-tip {
  color: #999;
  font-size: 12px;
}

.schema-title {
  margin: 16px 0 8px;
  font-weight: 600;
}

.schema-code {
  max-height: 260px;
  overflow: auto;
}
</style>
