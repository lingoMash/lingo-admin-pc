<script setup lang="tsx">
import type { DataTableColumns } from 'naive-ui'
import type { DocRow, DocStatus, KnowledgeDraft, SpaceType } from './data'
import { NButton, NSpace, NTag, useThemeVars } from 'naive-ui'
import { useChatUiStore } from '@/store'
import KnowledgeModal from './components/KnowledgeModal.vue'
import {
  collectFolderKeys,
  defaultFolderBySpace,
  defaultSummary,
  docRows,
  findFolder,
  findFolderPath,
  folderSummaries,
  folderTrees,
  spaceLabels,
  spaceTabs,
} from './data'

const themeVars = useThemeVars()
const chatUi = useChatUiStore()
const modalRef = ref<InstanceType<typeof KnowledgeModal>>()

const spaceType = ref<SpaceType>('department')
const selectedKey = ref(defaultFolderBySpace.department)
const keyword = ref('')
const appliedKeyword = ref('')
const statusFilter = ref<DocStatus | null>(null)
const previewVisible = ref(false)
const previewDoc = ref<DocRow | null>(null)
const uploadInputRef = ref<HTMLInputElement>()
const localDocs = ref<Record<SpaceType, DocRow[]>>({
  personal: [...docRows.personal],
  department: [...docRows.department],
  company: [...docRows.company],
})

const themeStyle = computed<Record<string, string>>(() => ({
  '--kb-primary': themeVars.value.primaryColor,
  '--kb-primary-soft': `color-mix(in srgb, ${themeVars.value.primaryColor} 12%, transparent)`,
  '--kb-border': themeVars.value.borderColor,
  '--kb-bg': themeVars.value.actionColor,
  '--kb-muted': themeVars.value.textColor3,
  '--kb-text': themeVars.value.textColor2,
  '--kb-surface': themeVars.value.cardColor,
}))

const currentTree = computed(() => folderTrees[spaceType.value])
const currentSpace = computed(() => spaceLabels[spaceType.value])
const selectedFolder = computed(() => findFolder(currentTree.value, selectedKey.value))
const breadcrumb = computed(() => findFolderPath(currentTree.value, selectedKey.value).join(' / '))
const selectedKeys = computed(() => [selectedKey.value])
const currentSummary = computed(() => folderSummaries[selectedKey.value] ?? defaultSummary)
const folderDocCount = computed(() => {
  const keys = new Set(collectFolderKeys(selectedFolder.value))
  return localDocs.value[spaceType.value].filter(doc => keys.has(doc.folderKey)).length
})
const isSummaryDirty = computed(() => chatUi.dirtyScopes[selectedKey.value] === true)

const summaryTag = computed<{ label: string, type: 'default' | 'warning' | 'success' }>(() => {
  if (!currentSummary.value.compiled)
    return { label: '待编译', type: 'default' }
  if (isSummaryDirty.value)
    return { label: 'llm_wiki 编译中', type: 'warning' }
  return { label: 'AI 已编译', type: 'success' }
})

/** 原型：模拟 agents 上传后的自动编译完成；后端接入后由编译任务回写状态 */
watch(isSummaryDirty, (dirty) => {
  if (!dirty)
    return
  const key = selectedKey.value
  window.setTimeout(() => chatUi.clearScopeDirty(key), 1800)
})

const statusOptions: Array<{ label: string, value: DocStatus }> = [
  { label: '已索引', value: 'indexed' },
  { label: '解析中', value: 'parsing' },
  { label: '失败', value: 'failed' },
]

const filteredDocs = computed(() => {
  const keys = new Set(collectFolderKeys(selectedFolder.value))
  const query = appliedKeyword.value.trim().toLowerCase()
  return localDocs.value[spaceType.value].filter((doc) => {
    if (!keys.has(doc.folderKey))
      return false
    if (statusFilter.value && doc.status !== statusFilter.value)
      return false
    if (query && !doc.title.toLowerCase().includes(query))
      return false
    return true
  })
})

function statusLabel(status: DocStatus) {
  return { indexed: '已索引', parsing: '解析中', failed: '失败' }[status]
}

function statusType(status: DocStatus): 'success' | 'warning' | 'error' {
  return status === 'indexed' ? 'success' : status === 'parsing' ? 'warning' : 'error'
}

function spaceTagType(type: SpaceType): 'default' | 'success' {
  return type === 'personal' ? 'default' : 'success'
}

function renderTreeLabel({ option }: { option: { label?: unknown, count?: number } }) {
  return h('div', { class: 'kb-tree-node' }, [
    h('span', { class: 'kb-tree-node-label' }, String(option.label ?? '')),
    option.count != null ? h('span', { class: 'kb-tree-node-count' }, String(option.count)) : null,
  ])
}

function onSelect(keys: Array<string | number>) {
  const key = keys[0]
  if (key != null)
    selectedKey.value = String(key)
}

function selectSpace(value: SpaceType) {
  spaceType.value = value
  selectedKey.value = defaultFolderBySpace[value]
}

function applySearch() {
  appliedKeyword.value = keyword.value.trim()
}

function resetSearch() {
  keyword.value = ''
  appliedKeyword.value = ''
  statusFilter.value = null
}

function openPreview(row: DocRow) {
  previewDoc.value = row
  previewVisible.value = true
}

function onCreated(payload: KnowledgeDraft) {
  window.$message.success(`知识库「${payload.name}」已创建（原型）`)
}

function notReady(name: string) {
  window.$message.info(`${name}将在后端接入后补齐`)
}

function triggerUpload() {
  uploadInputRef.value?.click()
}

function fileType(name: string) {
  const ext = name.split('.').pop()
  return ext && ext !== name ? ext.toUpperCase() : '文件'
}

function todayLabel() {
  const date = new Date()
  return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function onDirectoryUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length === 0)
    return

  const space = spaceType.value
  const folderKey = selectedKey.value
  const created: DocRow[] = files.map((file, index) => ({
    key: `upload-${Date.now()}-${index}`,
    folderKey,
    title: file.name,
    type: fileType(file.name),
    status: 'parsing',
    updatedAt: todayLabel(),
  }))

  localDocs.value[space].unshift(...created)
  chatUi.markScopeDirty(folderKey)
  window.$message.success(`已上传 ${files.length} 个文件，llm_wiki 开始编译`)

  window.setTimeout(() => {
    const rows = localDocs.value[space]
    for (const item of created) {
      const row = rows.find(doc => doc.key === item.key)
      if (row)
        row.status = 'indexed'
    }
    chatUi.clearScopeDirty(folderKey)
    window.$message.success('llm_wiki 编译完成')
  }, 1800)
}

const columns: DataTableColumns<DocRow> = [
  {
    title: '文档',
    key: 'title',
    render: row => h('div', { class: 'kb-doc-cell' }, [
      h('div', { class: 'kb-doc-title' }, row.title),
      h('div', { class: 'kb-doc-meta' }, `${row.type} · 更新 ${row.updatedAt}`),
    ]),
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row => h(
      NTag,
      { size: 'small', bordered: false, type: statusType(row.status) },
      { default: () => statusLabel(row.status) },
    ),
  },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    render: row => h(NSpace, { size: 4, justify: 'start' }, {
      default: () => [
        h(NButton, {
          text: true,
          type: 'primary',
          size: 'small',
          onClick: () => openPreview(row),
        }, { default: () => '查看' }),
        h(NButton, {
          text: true,
          size: 'small',
          onClick: () => notReady('文档编辑'),
        }, { default: () => '编辑' }),
      ],
    }),
  },
]
</script>

<template>
  <div class="knowledge-page" :style="themeStyle">
    <n-card :content-style="{ padding: 0 }">
      <template #header>
        <NSpace align="center" :size="8" wrap>
          <n-input
            v-model:value="keyword"
            placeholder="搜索文档或目录"
            clearable
            style="width: 220px"
            @keyup.enter="applySearch"
          />
          <n-select
            v-model:value="statusFilter"
            :options="statusOptions"
            placeholder="全部状态"
            clearable
            style="width: 130px"
          />
          <NButton type="primary" @click="applySearch">
            <template #icon>
              <icon-park-outline-search />
            </template>
            搜索
          </NButton>
          <NButton secondary @click="resetSearch">
            <template #icon>
              <icon-park-outline-refresh />
            </template>
            重置
          </NButton>
        </NSpace>
      </template>
      <template #header-extra>
        <NSpace :size="8" wrap>
          <NButton type="primary" @click="modalRef?.open()">
            <template #icon>
              <icon-park-outline-add-one />
            </template>
            新建知识库
          </NButton>
        </NSpace>
      </template>

      <div class="kb-tabs">
        <button
          v-for="tab in spaceTabs"
          :key="tab.value"
          type="button"
          class="kb-tab"
          :class="{ active: spaceType === tab.value }"
          @click="selectSpace(tab.value)"
        >
          {{ tab.label }}
          <span class="kb-tab-count">{{ tab.count }}</span>
        </button>
      </div>

      <div class="kb-workspace">
        <aside class="kb-tree-pane">
          <div class="kb-tree-head">
            <n-text depth="3">
              {{ currentSpace.owner }}
            </n-text>
            <NTag size="small" :bordered="false" :type="spaceTagType(spaceType)">
              {{ currentSpace.tag }}
            </NTag>
          </div>
          <n-tree
            block-line
            default-expand-all
            :data="currentTree"
            :selected-keys="selectedKeys"
            :render-label="renderTreeLabel"
            @update:selected-keys="onSelect"
          />
          <NButton text type="primary" size="small" class="kb-new-folder" @click="notReady('新建目录')">
            + 新建目录
          </NButton>
        </aside>

        <main class="kb-main">
          <div class="kb-main-head">
            <div class="kb-main-title">
              {{ selectedFolder?.label ?? '目录' }}
            </div>
            <div class="kb-main-sub">
              {{ breadcrumb }} · {{ filteredDocs.length }} 篇文档
            </div>
          </div>
          <n-data-table
            :columns="columns"
            :data="filteredDocs"
            :bordered="false"
            size="small"
            :row-key="(row: DocRow) => row.key"
          >
            <template #empty>
              <n-empty description="当前目录还没有文档" />
            </template>
          </n-data-table>
        </main>

        <aside class="kb-side">
          <div class="kb-side-head">
            <span class="kb-side-title">目录概要</span>
            <NTag size="small" :bordered="false" :type="summaryTag.type">
              {{ summaryTag.label }}
            </NTag>
          </div>
          <span class="kb-summary">{{ currentSummary.text }}</span>
          <span class="kb-side-meta">覆盖 {{ folderDocCount }} 篇文档 · {{ currentSummary.chunks }} 个切片</span>
          <NSpace :size="8" class="kb-side-actions">
            <NButton size="small" quaternary @click="notReady('编辑概要')">
              编辑
            </NButton>
            <NButton size="small" secondary @click="triggerUpload">
              上传
            </NButton>
          </NSpace>
          <span class="kb-side-meta">编译于 {{ currentSummary.compiledAt }}</span>
          <span class="kb-side-note">上传文件后由 llm_wiki 自动编译目录概要</span>
          <n-divider class="kb-divider" />
          <div class="kb-perm-row">
            <span>可见</span>
            <span class="kb-perm-value">{{ currentSpace.visibility }}</span>
          </div>
          <div class="kb-perm-row">
            <span>管理</span>
            <span class="kb-perm-value">{{ currentSpace.manager }}</span>
          </div>
          <NButton text type="primary" size="small" @click="notReady('权限设置')">
            权限设置
          </NButton>
        </aside>
      </div>
    </n-card>

    <n-drawer v-model:show="previewVisible" :width="560" placement="right">
      <n-drawer-content :title="previewDoc?.title ?? '文档预览'" closable>
        <NSpace vertical :size="12">
          <n-text depth="3">
            {{ previewDoc?.type }} · 更新 {{ previewDoc?.updatedAt }}
          </n-text>
          <n-divider class="kb-divider" />
          <p class="kb-preview-text">
            主板反复重启时，先确认供电是否稳定，再检查内存与接口接触。
          </p>
          <p class="kb-preview-text">
            1. 观察电源指示灯与风扇转速，确认是否反复上电。
          </p>
          <p class="kb-preview-text">
            2. 断电后重插内存，单条逐一验证。
          </p>
          <p class="kb-preview-text">
            3. 仍复现时按型号查阅《电源模块检测清单》。
          </p>
        </NSpace>
      </n-drawer-content>
    </n-drawer>

    <KnowledgeModal ref="modalRef" @success="onCreated" />
    <input
      ref="uploadInputRef"
      type="file"
      multiple
      class="kb-upload-input"
      @change="onDirectoryUpload"
    >
  </div>
</template>

<style scoped>
.knowledge-page {
  height: 100%;
}

.kb-tabs {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 20px;
  border-bottom: 1px solid var(--kb-border);
}

.kb-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 42px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--kb-muted);
  font-size: 14px;
  cursor: pointer;
}

.kb-tab.active {
  color: var(--kb-primary);
  font-weight: 500;
}

.kb-tab.active::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: var(--kb-primary);
}

.kb-tab-count {
  font-size: 12px;
}

.kb-workspace {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 260px;
  min-height: 420px;
}

.kb-tree-pane {
  padding: 12px;
  border-right: 1px solid var(--kb-border);
}

.kb-tree-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 8px 8px;
  font-size: 12px;
}

.kb-tree-node {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.kb-tree-node-label {
  overflow: hidden;
  white-space: nowrap;
}

.kb-tree-node-count {
  flex: none;
  font-size: 12px;
  color: var(--kb-muted);
}

.kb-tree-pane :deep(.n-tree-node-content) {
  width: 100%;
}

.kb-tree-pane :deep(.n-tree-node-content__text) {
  flex: 1;
  min-width: 0;
}

.kb-new-folder {
  margin-top: 8px;
}

.kb-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.kb-main-head {
  padding: 12px 16px;
}

.kb-main-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--kb-text);
}

.kb-main-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--kb-muted);
}

.kb-doc-cell {
  min-width: 0;
}

.kb-doc-title {
  font-size: 14px;
  color: var(--kb-text);
}

.kb-doc-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--kb-muted);
}

.kb-side {
  padding: 16px;
  border-left: 1px solid var(--kb-border);
  background: var(--kb-bg);
}

.kb-side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.kb-side-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--kb-text);
}

.kb-summary {
  display: block;
  margin: 12px 0 8px;
  font-size: 14px;
  line-height: 20px;
  color: var(--kb-text);
}

.kb-side-meta {
  display: block;
  font-size: 12px;
  color: var(--kb-muted);
}

.kb-side-actions {
  margin: 12px 0 8px;
}

.kb-side-note {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: var(--kb-muted);
}

.kb-upload-input {
  display: none;
}

.kb-divider {
  margin: 12px 0;
}

.kb-perm-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--kb-muted);
}

.kb-perm-value {
  color: var(--kb-text);
}

.kb-preview-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
}

@media (max-width: 1100px) {
  .kb-workspace {
    grid-template-columns: 180px minmax(0, 1fr);
  }

  .kb-side {
    grid-column: 1 / -1;
    border-top: 1px solid var(--kb-border);
    border-left: none;
  }
}

@media (max-width: 760px) {
  .kb-workspace {
    grid-template-columns: 1fr;
  }

  .kb-tree-pane {
    border-right: none;
    border-bottom: 1px solid var(--kb-border);
  }
}
</style>
