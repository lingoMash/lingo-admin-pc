<script setup lang="tsx">
import type { DataTableColumns, TreeOption } from 'naive-ui'
import type {
  KbDocument,
  KbDocumentStatus,
  KbFolderNode,
  KbGrant,
  KbSpace,
  KbSpaceCreatePayload,
  KbSpaceType,
} from '@/service'
import { usePermission } from '@/hooks'
import {
  createKbFolder,
  createKbSpace,
  deleteKbDocument,
  deleteKbFolder,
  deleteKbSpace,
  fetchKbDocument,
  fetchKbDocuments,
  fetchKbFolders,
  fetchKbGrants,
  fetchKbSpaces,
  fetchRoleList,
  ingestKbFile,
  rebuildKbFolderSummary,
  reindexKbDocument,
  replaceKbGrants,
  setKbSpaceStatus,
  updateKbDocument,
  updateKbFolder,
  updateKbFolderSummary,
  updateKbSpace,
  uploadFile,
} from '@/service'
import { $t, formatDateTime } from '@/utils'
import { NButton, NFlex, NSpace, NTag, useThemeVars } from 'naive-ui'
import KnowledgeModal from './components/KnowledgeModal.vue'

interface FolderTreeOption extends TreeOption {
  count?: number
}

const spaceTabs: KbSpaceType[] = ['personal', 'department', 'company']
/** 上级目录选择器的根节点哨兵：null 不能作为树选择值 */
const ROOT_FOLDER_KEY = '__root__'

const { hasTool } = usePermission()
const route = useRoute()
const themeVars = useThemeVars()
const modalRef = ref<InstanceType<typeof KnowledgeModal>>()

const spaces = ref<KbSpace[]>([])
const spaceType = ref<KbSpaceType>('personal')
const spaceId = ref<string | null>(null)
const folders = ref<KbFolderNode[]>([])
const selectedFolderId = ref<string | null>(null)
const keyword = ref('')
const appliedKeyword = ref('')
const statusFilter = ref<number | null>(null)
const docs = ref<KbDocument[]>([])
const docTotal = ref(0)
const page = ref(1)
const pageSize = ref(10)
const loadingSpaces = ref(false)
const loadingTree = ref(false)
const loadingDocs = ref(false)
const uploading = ref(false)
const uploadInputRef = ref<HTMLInputElement>()

const spaceModal = reactive({ visible: false, name: '', description: '' })
const folderModal = reactive({
  visible: false,
  mode: 'create' as 'create' | 'edit',
  id: null as string | null,
  name: '',
  parentKey: '',
  sort: 0,
})
const docModal = reactive({ visible: false, id: '', title: '', folderId: '' })
const summaryModal = reactive({ visible: false, text: '' })
const previewVisible = ref(false)
const previewDoc = ref<KbDocument | null>(null)
const grantDrawerVisible = ref(false)
const grantLoading = ref(false)
const grantSaving = ref(false)
const grants = ref<KbGrant[]>([])
const grantRoles = ref<Entity.Role[]>([])
const grantDraft = ref<Array<{ roleId: string, grantLevel: number }>>([])

/** 真实状态轮询：仅在上传 / 重建后等待后端任务回写，不使用假定时器改状态 */
let pollTimer: number | undefined
let pollToken = 0

const themeStyle = computed<Record<string, string>>(() => ({
  '--kb-primary': themeVars.value.primaryColor,
  '--kb-primary-soft': `color-mix(in srgb, ${themeVars.value.primaryColor} 12%, transparent)`,
  '--kb-border': themeVars.value.borderColor,
  '--kb-bg': themeVars.value.actionColor,
  '--kb-muted': themeVars.value.textColor3,
  '--kb-text': themeVars.value.textColor2,
  '--kb-surface': themeVars.value.cardColor,
}))

const currentSpaces = computed(() => spaces.value.filter(space => space.spaceType === spaceType.value))
const currentSpace = computed(() => spaces.value.find(space => space.id === spaceId.value) ?? null)
const spaceOptions = computed(() => currentSpaces.value.map(space => ({ label: space.name, value: space.id })))
const selectedFolder = computed(() => selectedFolderId.value ? findFolder(folders.value, selectedFolderId.value) : null)
const breadcrumb = computed(() => {
  if (!selectedFolder.value)
    return currentSpace.value?.name ?? ''
  return folderPath(folders.value, selectedFolder.value.id).join(' / ')
})

const level = computed(() => currentSpace.value?.grantLevel ?? 0)
const canManageSpace = computed(() => hasTool('kb.space.manage'))
const canCreateSpace = computed(() => hasTool('kb.read') || canManageSpace.value)
const canSpaceWrite = computed(() => canManageSpace.value && level.value >= 4)
const canFolderManage = computed(() => hasTool('kb.folder.manage') && level.value >= 4)
const canIngest = computed(() => hasTool('kb.ingest') && level.value >= 3)
const canDocUpdate = computed(() => hasTool('kb.doc.update') && level.value >= 3)
const canDocDelete = computed(() => hasTool('kb.doc.delete') && level.value >= 4)
const canSummaryEdit = computed(() => hasTool('kb.summary.edit') && level.value >= 4)
const canGrantManage = computed(() =>
  hasTool('kb.grant.manage')
  && level.value >= 4
  && currentSpace.value?.spaceType !== 'personal',
)

const spaceTagType = computed<'default' | 'success' | 'warning'>(() => {
  if (currentSpace.value?.status === 2)
    return 'warning'
  return currentSpace.value?.spaceType === 'personal' ? 'default' : 'success'
})

const spaceTagLabel = computed(() => {
  if (currentSpace.value?.status === 2)
    return $t('knowledge.spaceArchived')
  return currentSpace.value?.spaceTypeLabel ?? ''
})

const treeData = computed<FolderTreeOption[]>(() => toTreeOptions(folders.value))
const selectedKeys = computed(() => (selectedFolderId.value ? [selectedFolderId.value] : []))

const summaryMeta = computed<{ label: string, type: 'default' | 'warning' | 'success' | 'error' }>(() => {
  switch (selectedFolder.value?.summaryStatus) {
    case 1:
      return { label: $t('knowledge.summaryCompiling'), type: 'warning' }
    case 2:
      return { label: $t('knowledge.summaryCompiled'), type: 'success' }
    case 3:
      return { label: $t('knowledge.summaryFailed'), type: 'error' }
    default:
      return { label: $t('knowledge.summaryNone'), type: 'default' }
  }
})

const summarySource = computed(() => {
  switch (selectedFolder.value?.summarySource) {
    case 1:
      return $t('knowledge.summarySourceAi')
    case 2:
      return $t('knowledge.summarySourceManual')
    default:
      return ''
  }
})

const flatFolderOptions = computed(() => flattenFolders(folders.value))
const parentFolderOptions = computed(() =>
  folderModal.mode === 'edit' && folderModal.id
    ? buildParentOptions(folders.value, collectSubtreeIds(folders.value, folderModal.id))
    : buildParentOptions(folders.value, new Set()),
)

const spaceActionOptions = computed(() => [
  { label: $t('knowledge.spaceEdit'), key: 'edit' },
  {
    label: currentSpace.value?.status === 2 ? $t('knowledge.spaceActivate') : $t('knowledge.spaceArchive'),
    key: 'status',
  },
  { label: $t('knowledge.spaceDelete'), key: 'delete' },
])

const grantRoleOptions = computed(() =>
  grantRoles.value
    .filter(role => role.status === 1)
    .map(role => ({ label: role.name, value: role.id })),
)

const grantLevelOptions = computed(() => [
  { label: $t('knowledge.grantLevelRead'), value: 1 },
  { label: $t('knowledge.grantLevelAsk'), value: 2 },
  { label: $t('knowledge.grantLevelWrite'), value: 3 },
  { label: $t('knowledge.grantLevelManage'), value: 4 },
])

const statusOptions = computed(() => [
  { label: $t('knowledge.statusIndexed'), value: 2 },
  { label: $t('knowledge.statusParsing'), value: 1 },
  { label: $t('knowledge.statusFailed'), value: 3 },
  { label: $t('knowledge.statusDraft'), value: 0 },
])

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: docTotal.value,
  pageSizes: [10, 20, 50],
  showSizePicker: true,
  onChange: (next: number) => {
    page.value = next
    void loadDocs()
  },
  onUpdatePageSize: (size: number) => {
    pageSize.value = size
    page.value = 1
    void loadDocs()
  },
}))

function toTreeOptions(nodes: KbFolderNode[]): FolderTreeOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: node.name,
    count: node.docCount,
    children: node.children.length ? toTreeOptions(node.children) : undefined,
  }))
}

function findFolder(nodes: KbFolderNode[], id: string): KbFolderNode | undefined {
  for (const node of nodes) {
    if (node.id === id)
      return node
    const found = findFolder(node.children, id)
    if (found)
      return found
  }
}

function folderPath(nodes: KbFolderNode[], id: string, trail: string[] = []): string[] {
  for (const node of nodes) {
    const next = [...trail, node.name]
    if (node.id === id)
      return next
    const found = folderPath(node.children, id, next)
    if (found.length)
      return found
  }
  return []
}

function flattenFolders(nodes: KbFolderNode[], trail: string[] = []): Array<{ label: string, value: string }> {
  return nodes.flatMap((node) => {
    const next = [...trail, node.name]
    return [
      { label: next.join(' / '), value: node.id },
      ...flattenFolders(node.children, next),
    ]
  })
}

function collectSubtreeIds(nodes: KbFolderNode[], id: string): Set<string> {
  const target = findFolder(nodes, id)
  const ids = new Set<string>()
  const walk = (node: KbFolderNode) => {
    ids.add(node.id)
    node.children.forEach(walk)
  }
  if (target)
    walk(target)
  return ids
}

function buildParentOptions(nodes: KbFolderNode[], excluded: Set<string>): TreeOption[] {
  return nodes
    .filter(node => !excluded.has(node.id))
    .map(node => ({
      label: node.name,
      key: node.id,
      children: node.children.length ? buildParentOptions(node.children, excluded) : undefined,
    }))
}

function renderTreeLabel({ option }: { option: TreeOption }) {
  const count = (option as FolderTreeOption).count
  return h('div', { class: 'kb-tree-node' }, [
    h('span', { class: 'kb-tree-node-label' }, String(option.label ?? '')),
    count != null ? h('span', { class: 'kb-tree-node-count' }, String(count)) : null,
  ])
}

function spaceCount(type: KbSpaceType) {
  return spaces.value.filter(space => space.spaceType === type).length
}

function queryString(value: unknown) {
  return typeof value === 'string' && value ? value : null
}

async function loadSpaces() {
  loadingSpaces.value = true
  try {
    const res = await fetchKbSpaces()
    if (!res.isSuccess)
      return
    spaces.value = res.data ?? []
    if (!spaces.value.some(space => space.id === spaceId.value)) {
      const first = spaces.value[0]
      if (first) {
        spaceType.value = first.spaceType
        spaceId.value = first.id
      }
      else {
        spaceId.value = null
      }
    }
  }
  finally {
    loadingSpaces.value = false
  }
}

async function loadTree() {
  if (!spaceId.value) {
    folders.value = []
    selectedFolderId.value = null
    return
  }
  loadingTree.value = true
  try {
    const res = await fetchKbFolders(spaceId.value)
    if (!res.isSuccess)
      return
    folders.value = res.data ?? []
    if (selectedFolderId.value && !findFolder(folders.value, selectedFolderId.value))
      selectedFolderId.value = null
  }
  finally {
    loadingTree.value = false
  }
}

async function loadDocs() {
  if (!spaceId.value) {
    docs.value = []
    docTotal.value = 0
    return
  }
  loadingDocs.value = true
  try {
    const res = await fetchKbDocuments(spaceId.value, {
      folderId: selectedFolderId.value ?? undefined,
      keyword: appliedKeyword.value || undefined,
      status: statusFilter.value ?? undefined,
      page: page.value,
      pageSize: pageSize.value,
    })
    if (!res.isSuccess)
      return
    docs.value = res.data.list ?? []
    docTotal.value = res.data.total ?? 0
  }
  finally {
    loadingDocs.value = false
  }
}

function refreshWorkspace() {
  void Promise.all([loadTree(), loadDocs()])
}

function cancelPoll() {
  pollToken += 1
  if (pollTimer != null) {
    window.clearTimeout(pollTimer)
    pollTimer = undefined
  }
}

function schedulePoll(token: number) {
  if (token !== pollToken)
    return
  pollTimer = window.setTimeout(async () => {
    pollTimer = undefined
    if (token !== pollToken)
      return
    await Promise.all([loadTree(), loadDocs()])
    const docBusy = docs.value.some(doc => doc.status === 'parsing' || doc.status === 'draft')
    const summaryBusy = selectedFolder.value?.summaryStatus === 1
    if (docBusy || summaryBusy)
      schedulePoll(token)
  }, 1500)
}

/** 上传 / 重建后按后端真实状态轮询，直到任务回写完成 */
function pollUntilIdle() {
  cancelPoll()
  schedulePoll(pollToken)
}

function selectSpace(id: string | null) {
  if (id === spaceId.value)
    return
  spaceId.value = id
  selectedFolderId.value = null
  page.value = 1
  cancelPoll()
  refreshWorkspace()
}

function selectType(type: KbSpaceType) {
  if (type === spaceType.value)
    return
  spaceType.value = type
  const first = spaces.value.find(space => space.spaceType === type)
  cancelPoll()
  spaceId.value = first?.id ?? null
  selectedFolderId.value = null
  page.value = 1
  refreshWorkspace()
}

function onSelectFolder(keys: Array<string | number>) {
  const key = keys[0]
  const next = key == null ? null : String(key)
  if (next === selectedFolderId.value)
    return
  selectedFolderId.value = next
  page.value = 1
  cancelPoll()
  void loadDocs()
}

function applySearch() {
  appliedKeyword.value = keyword.value.trim()
  page.value = 1
  void loadDocs()
}

function resetSearch() {
  keyword.value = ''
  appliedKeyword.value = ''
  statusFilter.value = null
  page.value = 1
  void loadDocs()
}

async function onSpaceCreated(payload: KbSpaceCreatePayload) {
  const res = await createKbSpace(payload)
  if (!res.isSuccess || !res.data)
    return
  window.$message.success($t('knowledge.spaceCreated'))
  await loadSpaces()
  spaceType.value = res.data.spaceType
  spaceId.value = res.data.id
  selectedFolderId.value = null
  cancelPoll()
  refreshWorkspace()
}

function openSpaceEdit() {
  if (!currentSpace.value)
    return
  spaceModal.name = currentSpace.value.name
  spaceModal.description = currentSpace.value.description ?? ''
  spaceModal.visible = true
}

async function saveSpace() {
  if (!spaceId.value)
    return
  const name = spaceModal.name.trim()
  if (!name) {
    window.$message.warning($t('knowledge.spaceNameRequired'))
    return
  }
  const res = await updateKbSpace(spaceId.value, {
    name,
    description: spaceModal.description.trim() || null,
  })
  if (!res.isSuccess)
    return
  spaceModal.visible = false
  window.$message.success($t('knowledge.spaceUpdated'))
  await loadSpaces()
}

function onSpaceAction(key: string | number) {
  if (!currentSpace.value)
    return
  if (key === 'edit') {
    openSpaceEdit()
    return
  }
  if (key === 'status') {
    const archived = currentSpace.value.status === 2
    window.$dialog.warning({
      title: archived ? $t('knowledge.spaceActivate') : $t('knowledge.spaceArchive'),
      content: archived
        ? $t('knowledge.spaceActivateConfirm', { name: currentSpace.value.name })
        : $t('knowledge.spaceArchiveConfirm', { name: currentSpace.value.name }),
      positiveText: $t('common.confirm'),
      negativeText: $t('common.cancel'),
      onPositiveClick: async () => {
        if (!spaceId.value)
          return
        const res = await setKbSpaceStatus(spaceId.value, archived ? 1 : 2)
        if (res.isSuccess) {
          window.$message.success(archived ? $t('knowledge.spaceActivated') : $t('knowledge.spaceArchivedDone'))
          await loadSpaces()
        }
      },
    })
    return
  }
  if (key === 'delete') {
    window.$dialog.warning({
      title: $t('knowledge.spaceDelete'),
      content: $t('knowledge.spaceDeleteConfirm', { name: currentSpace.value.name }),
      positiveText: $t('common.confirm'),
      negativeText: $t('common.cancel'),
      onPositiveClick: async () => {
        if (!spaceId.value)
          return
        const res = await deleteKbSpace(spaceId.value)
        if (!res.isSuccess)
          return
        window.$message.success($t('knowledge.spaceDeleted'))
        cancelPoll()
        await loadSpaces()
        refreshWorkspace()
      },
    })
  }
}

function openFolderCreate() {
  folderModal.mode = 'create'
  folderModal.id = null
  folderModal.name = ''
  folderModal.parentKey = selectedFolderId.value ?? ROOT_FOLDER_KEY
  folderModal.sort = 0
  folderModal.visible = true
}

function openFolderEdit() {
  if (!selectedFolder.value)
    return
  folderModal.mode = 'edit'
  folderModal.id = selectedFolder.value.id
  folderModal.name = selectedFolder.value.name
  folderModal.parentKey = selectedFolder.value.parentId ?? ROOT_FOLDER_KEY
  folderModal.sort = selectedFolder.value.sort
  folderModal.visible = true
}

async function saveFolder() {
  if (!spaceId.value)
    return
  const name = folderModal.name.trim()
  if (!name) {
    window.$message.warning($t('knowledge.folderNameRequired'))
    return
  }
  const parentId = folderModal.parentKey === ROOT_FOLDER_KEY ? null : folderModal.parentKey
  const res = folderModal.mode === 'create'
    ? await createKbFolder(spaceId.value, { parentId, name })
    : await updateKbFolder(spaceId.value, folderModal.id!, { parentId, name, sort: folderModal.sort })
  if (!res.isSuccess)
    return
  folderModal.visible = false
  window.$message.success(folderModal.mode === 'create' ? $t('knowledge.folderCreated') : $t('knowledge.folderUpdated'))
  await loadTree()
  void loadDocs()
}

function deleteFolder() {
  if (!spaceId.value || !selectedFolder.value)
    return
  const target = selectedFolder.value
  window.$dialog.warning({
    title: $t('knowledge.folderDelete'),
    content: $t('knowledge.folderDeleteConfirm', { name: target.name }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const res = await deleteKbFolder(spaceId.value!, target.id)
      if (!res.isSuccess)
        return
      window.$message.success($t('knowledge.folderDeleted'))
      selectedFolderId.value = null
      await Promise.all([loadTree(), loadDocs()])
    },
  })
}

function triggerUpload() {
  if (!selectedFolderId.value || uploading.value)
    return
  uploadInputRef.value?.click()
}

async function onUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length || !spaceId.value || !selectedFolderId.value)
    return

  const targetSpaceId = spaceId.value
  const targetFolderId = selectedFolderId.value
  uploading.value = true
  let success = 0
  let failed = 0
  try {
    for (const file of files) {
      if (!/\.(?:md|markdown|txt|pdf|docx|xlsx)$/i.test(file.name)) {
        failed += 1
        continue
      }
      const form = new FormData()
      form.append('file', file)
      const uploaded = await uploadFile(form)
      if (!uploaded.isSuccess || !uploaded.data) {
        failed += 1
        continue
      }
      const ingested = await ingestKbFile({
        spaceId: targetSpaceId,
        folderId: targetFolderId,
        fileId: uploaded.data.id,
        title: file.name,
      })
      if (ingested.isSuccess)
        success += 1
      else
        failed += 1
    }
  }
  finally {
    uploading.value = false
  }

  if (success)
    window.$message.success($t('knowledge.uploadResult', { success, failed }))
  else if (failed)
    window.$message.error($t('knowledge.uploadFailed'))
  page.value = 1
  await Promise.all([loadTree(), loadDocs()])
  if (success)
    pollUntilIdle()
}

function openDocEdit(row: KbDocument) {
  docModal.id = row.id
  docModal.title = row.title
  docModal.folderId = row.folderId
  docModal.visible = true
}

async function saveDoc() {
  if (!spaceId.value)
    return
  const title = docModal.title.trim()
  if (!title) {
    window.$message.warning($t('knowledge.documentTitleRequired'))
    return
  }
  const res = await updateKbDocument(spaceId.value, docModal.id, {
    title,
    folderId: docModal.folderId,
  })
  if (!res.isSuccess)
    return
  docModal.visible = false
  window.$message.success($t('knowledge.documentUpdated'))
  refreshWorkspace()
}

function deleteDoc(row: KbDocument) {
  if (!spaceId.value)
    return
  window.$dialog.warning({
    title: $t('knowledge.documentDelete'),
    content: $t('knowledge.documentDeleteConfirm', { title: row.title }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const res = await deleteKbDocument(spaceId.value!, row.id)
      if (!res.isSuccess)
        return
      window.$message.success($t('knowledge.documentDeleted'))
      refreshWorkspace()
    },
  })
}

async function reindexDoc(row: KbDocument) {
  if (!spaceId.value)
    return
  const res = await reindexKbDocument(spaceId.value, row.id)
  if (!res.isSuccess)
    return
  window.$message.success($t('knowledge.documentReindexed'))
  row.status = 'draft'
  row.statusCode = 0
  pollUntilIdle()
}

async function openPreview(row: KbDocument) {
  previewDoc.value = row
  previewVisible.value = true
  if (!spaceId.value)
    return
  const res = await fetchKbDocument(spaceId.value, row.id)
  if (res.isSuccess && res.data)
    previewDoc.value = res.data
}

function openSummaryEdit() {
  if (!selectedFolder.value)
    return
  summaryModal.text = selectedFolder.value.summary ?? ''
  summaryModal.visible = true
}

async function saveSummary() {
  if (!spaceId.value || !selectedFolder.value)
    return
  const text = summaryModal.text.trim()
  if (!text) {
    window.$message.warning($t('knowledge.summaryRequired'))
    return
  }
  const res = await updateKbFolderSummary(spaceId.value, selectedFolder.value.id, {
    summary: text,
    versionNo: selectedFolder.value.summaryVersion,
  })
  if (!res.isSuccess)
    return
  summaryModal.visible = false
  window.$message.success($t('knowledge.summarySaved'))
  await loadTree()
}

async function rebuildSummary() {
  if (!spaceId.value || !selectedFolder.value)
    return
  const folderId = selectedFolder.value.id
  const res = await rebuildKbFolderSummary(spaceId.value, folderId)
  if (!res.isSuccess)
    return
  window.$message.success($t('knowledge.summaryRebuildSubmitted'))
  const folder = findFolder(folders.value, folderId)
  if (folder)
    folder.summaryStatus = 1
  pollUntilIdle()
}

function openGrants() {
  if (!spaceId.value || !canGrantManage.value)
    return
  grantDrawerVisible.value = true
  grantLoading.value = true
  grantDraft.value = []
  void Promise.all([fetchKbGrants(spaceId.value), fetchRoleList()])
    .then(([grantRes, roleRes]) => {
      if (grantRes.isSuccess) {
        grants.value = grantRes.data ?? []
        grantDraft.value = grants.value.map(grant => ({ roleId: grant.roleId, grantLevel: grant.grantLevel }))
      }
      if (roleRes.isSuccess)
        grantRoles.value = roleRes.data ?? []
    })
    .finally(() => {
      grantLoading.value = false
    })
}

function roleOptionsFor(index: number) {
  const used = new Set(grantDraft.value.filter((_, itemIndex) => itemIndex !== index).map(item => item.roleId))
  return grantRoleOptions.value.filter(option => !used.has(option.value))
}

function addGrant() {
  const used = new Set(grantDraft.value.map(item => item.roleId))
  const role = grantRoles.value.find(item => item.status === 1 && !used.has(item.id))
  if (!role) {
    window.$message.info($t('knowledge.grantNoMoreRole'))
    return
  }
  grantDraft.value.push({ roleId: role.id, grantLevel: 1 })
}

function removeGrant(index: number) {
  grantDraft.value.splice(index, 1)
}

async function saveGrants() {
  if (!spaceId.value)
    return
  if (grantDraft.value.some(item => !item.roleId)) {
    window.$message.warning($t('knowledge.grantRoleRequired'))
    return
  }
  grantSaving.value = true
  try {
    const res = await replaceKbGrants(spaceId.value, grantDraft.value)
    if (!res.isSuccess)
      return
    grants.value = res.data ?? []
    window.$message.success($t('knowledge.grantSaved'))
    grantDrawerVisible.value = false
  }
  finally {
    grantSaving.value = false
  }
}

function statusLabel(status: KbDocumentStatus) {
  return {
    draft: $t('knowledge.statusDraft'),
    parsing: $t('knowledge.statusParsing'),
    indexed: $t('knowledge.statusIndexed'),
    failed: $t('knowledge.statusFailed'),
    archived: $t('knowledge.statusArchived'),
  }[status]
}

function statusType(status: KbDocumentStatus): 'default' | 'success' | 'warning' | 'error' {
  return status === 'indexed'
    ? 'success'
    : status === 'parsing'
      ? 'warning'
      : status === 'failed'
        ? 'error'
        : 'default'
}

function docTypeLabel(doc: KbDocument) {
  return doc.docType === 'markdown' ? 'Markdown' : doc.docType === 'text' ? 'TXT' : doc.docType.toUpperCase()
}

const columns = computed<DataTableColumns<KbDocument>>(() => [
  {
    title: $t('knowledge.document'),
    key: 'title',
    render: row => h('div', { class: 'kb-doc-cell' }, [
      h('div', { class: 'kb-doc-title' }, row.title),
      h('div', { class: 'kb-doc-meta' }, `${docTypeLabel(row)} · ${$t('knowledge.updatedAt', { time: formatDateTime(row.updatedAt) })}`),
    ]),
  },
  {
    title: $t('knowledge.documentStatus'),
    key: 'status',
    width: '6em',
    align: 'center',
    render: row => h(
      NTag,
      {
        size: 'small',
        bordered: false,
        type: statusType(row.status),
        title: row.errorMsg ?? undefined,
      },
      { default: () => statusLabel(row.status) },
    ),
  },
  {
    title: $t('knowledge.documentChunks'),
    key: 'chunkCount',
    width: '5em',
    align: 'center',
  },
  {
    title: $t('common.actions'),
    key: 'actions',
    width: '19em',
    align: 'center',
    render: row => h(NSpace, { justify: 'center' }, {
      default: () => [
        h(NButton, {
          size: 'small',
          onClick: () => openPreview(row),
        }, { default: () => $t('knowledge.documentView') }),
        canDocUpdate.value
          ? h(NButton, {
              size: 'small',
              onClick: () => openDocEdit(row),
            }, { default: () => $t('common.edit') })
          : null,
        canIngest.value && row.fileId
          ? h(NButton, {
              size: 'small',
              onClick: () => reindexDoc(row),
            }, { default: () => $t('knowledge.documentReindex') })
          : null,
        canDocDelete.value
          ? h(NButton, {
              size: 'small',
              type: 'error',
              onClick: () => deleteDoc(row),
            }, { default: () => $t('common.delete') })
          : null,
      ],
    }),
  },
])

async function applyDeepLink() {
  const spaceQuery = queryString(route.query.spaceId)
  if (!spaceQuery)
    return
  const space = spaces.value.find(item => item.id === spaceQuery)
  if (!space)
    return
  spaceType.value = space.spaceType
  spaceId.value = space.id
  cancelPoll()
  await loadTree()
  const folderQuery = queryString(route.query.folderId)
  selectedFolderId.value = folderQuery && findFolder(folders.value, folderQuery) ? folderQuery : null
  page.value = 1
  await loadDocs()
  const docQuery = queryString(route.query.docId)
  if (docQuery) {
    const res = await fetchKbDocument(space.id, docQuery)
    if (res.isSuccess && res.data) {
      previewDoc.value = res.data
      previewVisible.value = true
    }
  }
}

onMounted(async () => {
  await loadSpaces()
  if (queryString(route.query.spaceId))
    await applyDeepLink()
  else
    refreshWorkspace()
})

watch(
  () => [route.query.spaceId, route.query.folderId, route.query.docId],
  () => {
    if (route.name !== 'knowledgeLibrary' || !spaces.value.length)
      return
    if (queryString(route.query.spaceId))
      void applyDeepLink()
  },
)

onBeforeUnmount(cancelPoll)
</script>

<template>
  <div class="knowledge-page" :style="themeStyle">
    <n-card :content-style="{ padding: 0 }">
      <template #header>
        <NFlex>
          <n-input
            v-model:value="keyword"
            :placeholder="$t('knowledge.searchPlaceholder')"
            clearable
            style="width: 220px"
            @keyup.enter="applySearch"
          />
          <n-select
            v-model:value="statusFilter"
            :options="statusOptions"
            :placeholder="$t('knowledge.allStatus')"
            clearable
            style="width: 150px"
            @update:value="() => { page = 1; loadDocs() }"
          />
          <NButton type="primary" @click="applySearch">
            <template #icon>
              <icon-park-outline-search />
            </template>
            {{ $t('common.search') }}
          </NButton>
          <NButton strong secondary @click="resetSearch">
            <template #icon>
              <icon-park-outline-redo />
            </template>
            {{ $t('common.reset') }}
          </NButton>
        </NFlex>
      </template>
      <template #header-extra>
        <NFlex>
          <NButton v-if="canCreateSpace" type="primary" @click="modalRef?.open()">
            <template #icon>
              <icon-park-outline-add-one />
            </template>
            {{ $t('knowledge.createSpace') }}
          </NButton>
        </NFlex>
      </template>

      <div class="kb-tabs">
        <button
          v-for="tab in spaceTabs"
          :key="tab"
          type="button"
          class="kb-tab"
          :class="{ active: spaceType === tab }"
          @click="selectType(tab)"
        >
          {{ tab === 'personal' ? $t('knowledge.tabPersonal') : tab === 'department' ? $t('knowledge.tabDepartment') : $t('knowledge.tabCompany') }}
          <span class="kb-tab-count">{{ spaceCount(tab) }}</span>
        </button>
      </div>

      <div v-if="currentSpace" class="kb-workspace">
        <aside class="kb-tree-pane">
          <div class="kb-tree-head">
            <n-select
              :value="spaceId"
              :options="spaceOptions"
              size="small"
              :placeholder="$t('knowledge.selectSpace')"
              @update:value="selectSpace"
            />
            <NTag size="small" :bordered="false" :type="spaceTagType">
              {{ spaceTagLabel }}
            </NTag>
          </div>
          <div v-if="canFolderManage || canSpaceWrite" class="kb-tree-actions">
            <template v-if="canFolderManage">
              <NButton size="small" type="primary" secondary @click="openFolderCreate">
                <template #icon>
                  <icon-park-outline-add-one />
                </template>
                {{ $t('knowledge.folderCreate') }}
              </NButton>
              <NButton size="small" :disabled="!selectedFolder" @click="openFolderEdit">
                {{ $t('common.edit') }}
              </NButton>
              <NButton size="small" type="error" :disabled="!selectedFolder" @click="deleteFolder">
                {{ $t('common.delete') }}
              </NButton>
            </template>
            <n-dropdown v-if="canSpaceWrite" trigger="click" :options="spaceActionOptions" @select="onSpaceAction">
              <NButton size="small" secondary>
                {{ $t('knowledge.spaceActions') }}
              </NButton>
            </n-dropdown>
          </div>
          <n-spin :show="loadingTree">
            <n-tree
              v-if="treeData.length"
              block-line
              default-expand-all
              :data="treeData"
              :selected-keys="selectedKeys"
              :render-label="renderTreeLabel"
              @update:selected-keys="onSelectFolder"
            />
            <n-empty
              v-else
              size="small"
              :description="$t('knowledge.folderEmpty')"
              class="kb-tree-empty"
            />
          </n-spin>
        </aside>

        <main class="kb-main">
          <div class="kb-main-head">
            <div class="kb-main-title">
              {{ selectedFolder?.name ?? currentSpace.name }}
            </div>
            <div class="kb-main-sub">
              {{ breadcrumb }} · {{ $t('knowledge.documentTotal', { total: docTotal }) }}
            </div>
          </div>
          <n-data-table
            remote
            :columns="columns"
            :data="docs"
            :loading="loadingDocs"
            :pagination="pagination"
            :bordered="false"
            size="small"
            :row-key="(row: KbDocument) => row.id"
          >
            <template #empty>
              <n-empty :description="$t('knowledge.documentEmpty')" />
            </template>
          </n-data-table>
        </main>

        <aside class="kb-side">
          <div class="kb-side-head">
            <span class="kb-side-title">{{ $t('knowledge.summary') }}</span>
            <NTag v-if="selectedFolder" size="small" :bordered="false" :type="summaryMeta.type">
              {{ summaryMeta.label }}
            </NTag>
          </div>
          <template v-if="selectedFolder">
            <span class="kb-summary">{{ selectedFolder.summary || $t('knowledge.summaryEmpty') }}</span>
            <span class="kb-side-meta">
              {{ $t('knowledge.summaryDocCount', { count: selectedFolder.docCount }) }}
              <template v-if="summarySource">
                · {{ summarySource }}
              </template>
            </span>
            <NSpace vertical :size="8" class="kb-side-actions">
              <NButton v-if="canIngest" size="small" type="primary" block :loading="uploading" @click="triggerUpload">
                {{ $t('knowledge.upload') }}
              </NButton>
              <NFlex v-if="canSummaryEdit" justify="center" :size="8">
                <NButton size="small" secondary @click="openSummaryEdit">
                  {{ $t('common.edit') }}
                </NButton>
                <NButton size="small" secondary @click="rebuildSummary">
                  {{ $t('knowledge.summaryRebuild') }}
                </NButton>
              </NFlex>
            </NSpace>
            <span class="kb-side-meta">
              {{ $t('knowledge.summaryCompiledAt', { time: formatDateTime(selectedFolder.summaryCompiledAt) }) }}
            </span>
            <span class="kb-side-note">{{ $t('knowledge.summaryAutoNote') }}</span>
          </template>
          <template v-else>
            <span class="kb-summary">{{ $t('knowledge.summarySelectFolder') }}</span>
          </template>
          <n-divider class="kb-divider" />
          <div class="kb-perm-row">
            <span>{{ $t('knowledge.myLevel') }}</span>
            <span class="kb-perm-value">{{ currentSpace.grantLevelName }}</span>
          </div>
          <div class="kb-perm-row">
            <span>{{ $t('knowledge.spaceVisibleRange') }}</span>
            <span class="kb-perm-value">{{ currentSpace.spaceTypeLabel }}</span>
          </div>
          <div v-if="currentSpace.description" class="kb-space-desc">
            {{ currentSpace.description }}
          </div>
          <NButton v-if="canGrantManage" size="small" type="primary" secondary block @click="openGrants">
            {{ $t('knowledge.grantManage') }}
          </NButton>
        </aside>
      </div>

      <div v-else class="kb-empty">
        <n-empty v-if="!loadingSpaces" :description="$t('knowledge.spaceEmpty')">
          <template #extra>
            <NButton v-if="canCreateSpace" type="primary" @click="modalRef?.open()">
              {{ $t('knowledge.createSpace') }}
            </NButton>
          </template>
        </n-empty>
        <n-spin v-else size="small" />
      </div>
    </n-card>

    <n-drawer v-model:show="previewVisible" :width="560" placement="right">
      <n-drawer-content :title="previewDoc?.title ?? $t('knowledge.documentDetail')" closable>
        <template v-if="previewDoc">
          <NSpace vertical :size="12">
            <div class="kb-detail-row">
              <span>{{ $t('knowledge.documentStatus') }}</span>
              <NTag size="small" :bordered="false" :type="statusType(previewDoc.status)">
                {{ statusLabel(previewDoc.status) }}
              </NTag>
            </div>
            <div class="kb-detail-row">
              <span>{{ $t('knowledge.documentType') }}</span><b>{{ docTypeLabel(previewDoc) }}</b>
            </div>
            <div class="kb-detail-row">
              <span>{{ $t('knowledge.documentChunks') }}</span><b>{{ previewDoc.chunkCount }}</b>
            </div>
            <div class="kb-detail-row">
              <span>{{ $t('knowledge.documentCreatedAt') }}</span><b>{{ formatDateTime(previewDoc.createdAt) }}</b>
            </div>
            <div class="kb-detail-row">
              <span>{{ $t('knowledge.documentUpdatedAt') }}</span><b>{{ formatDateTime(previewDoc.updatedAt) }}</b>
            </div>
            <n-divider class="kb-divider" />
            <p v-if="previewDoc.errorMsg" class="kb-preview-error">
              {{ previewDoc.errorMsg }}
            </p>
            <p class="kb-side-note">
              {{ $t('knowledge.documentContentHint') }}
            </p>
          </NSpace>
        </template>
        <n-spin v-else size="small" />
      </n-drawer-content>
    </n-drawer>

    <n-modal
      v-model:show="spaceModal.visible"
      preset="card"
      :title="$t('knowledge.spaceEdit')"
      :style="{ width: '480px', maxWidth: 'calc(100vw - 32px)' }"
    >
      <n-form label-placement="top">
        <n-form-item :label="$t('knowledge.spaceName')">
          <n-input v-model:value="spaceModal.name" :maxlength="128" />
        </n-form-item>
        <n-form-item :label="$t('knowledge.spaceDescription')">
          <n-input
            v-model:value="spaceModal.description"
            type="textarea"
            :maxlength="1000"
            show-count
            :autosize="{ minRows: 3, maxRows: 4 }"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="spaceModal.visible = false">
            {{ $t('common.cancel') }}
          </NButton>
          <NButton type="primary" @click="saveSpace">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <n-modal
      v-model:show="folderModal.visible"
      preset="card"
      :title="folderModal.mode === 'create' ? $t('knowledge.folderCreate') : $t('knowledge.folderEdit')"
      :style="{ width: '460px', maxWidth: 'calc(100vw - 32px)' }"
    >
      <n-form label-placement="top">
        <n-form-item :label="$t('knowledge.folderName')">
          <n-input v-model:value="folderModal.name" :maxlength="128" />
        </n-form-item>
        <n-form-item :label="$t('knowledge.folderParent')">
          <n-tree-select
            v-model:value="folderModal.parentKey"
            :options="[{ label: $t('knowledge.folderRoot'), key: ROOT_FOLDER_KEY }, ...parentFolderOptions]"
            :placeholder="$t('knowledge.folderRoot')"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="folderModal.visible = false">
            {{ $t('common.cancel') }}
          </NButton>
          <NButton type="primary" @click="saveFolder">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <n-modal
      v-model:show="docModal.visible"
      preset="card"
      :title="$t('knowledge.documentEdit')"
      :style="{ width: '460px', maxWidth: 'calc(100vw - 32px)' }"
    >
      <n-form label-placement="top">
        <n-form-item :label="$t('knowledge.documentTitle')">
          <n-input v-model:value="docModal.title" :maxlength="256" />
        </n-form-item>
        <n-form-item :label="$t('knowledge.documentFolder')">
          <n-select v-model:value="docModal.folderId" :options="flatFolderOptions" />
        </n-form-item>
      </n-form>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="docModal.visible = false">
            {{ $t('common.cancel') }}
          </NButton>
          <NButton type="primary" @click="saveDoc">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <n-modal
      v-model:show="summaryModal.visible"
      preset="card"
      :title="$t('knowledge.summaryEdit')"
      :style="{ width: '600px', maxWidth: 'calc(100vw - 32px)' }"
    >
      <n-input
        v-model:value="summaryModal.text"
        type="textarea"
        :maxlength="4000"
        show-count
        :autosize="{ minRows: 6, maxRows: 12 }"
        :placeholder="$t('knowledge.summaryPlaceholder')"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="summaryModal.visible = false">
            {{ $t('common.cancel') }}
          </NButton>
          <NButton type="primary" @click="saveSummary">
            {{ $t('common.save') }}
          </NButton>
        </NSpace>
      </template>
    </n-modal>

    <n-drawer v-model:show="grantDrawerVisible" :width="520" placement="right">
      <n-drawer-content :title="$t('knowledge.grantManage')" closable>
        <n-spin :show="grantLoading">
          <div class="kb-grant-list">
            <div v-for="(item, index) in grantDraft" :key="index" class="kb-grant-row">
              <n-select
                v-model:value="item.roleId"
                :options="roleOptionsFor(index)"
                :placeholder="$t('knowledge.grantRole')"
                filterable
                class="kb-grant-role"
              />
              <n-select
                v-model:value="item.grantLevel"
                :options="grantLevelOptions"
                class="kb-grant-level"
              />
              <NButton text type="error" size="small" @click="removeGrant(index)">
                {{ $t('common.delete') }}
              </NButton>
            </div>
            <n-empty v-if="!grantDraft.length && !grantLoading" size="small" :description="$t('knowledge.grantEmpty')" />
            <NButton text type="primary" size="small" @click="addGrant">
              {{ $t('knowledge.grantAdd') }}
            </NButton>
            <p class="kb-side-note">
              {{ $t('knowledge.grantHint') }}
            </p>
          </div>
        </n-spin>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="grantDrawerVisible = false">
              {{ $t('common.cancel') }}
            </NButton>
            <NButton type="primary" :loading="grantSaving" @click="saveGrants">
              {{ $t('common.save') }}
            </NButton>
          </NSpace>
        </template>
      </n-drawer-content>
    </n-drawer>

    <KnowledgeModal ref="modalRef" :can-manage="canManageSpace" @success="onSpaceCreated" />
    <input
      ref="uploadInputRef"
      type="file"
      multiple
      accept=".md,.markdown,.txt,.pdf,.docx,.xlsx"
      class="kb-upload-input"
      @change="onUpload"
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
  gap: 6px;
  height: 44px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--kb-muted);
  font-size: 14px;
  cursor: pointer;
  transition: color 0.2s;
}

.kb-tab:hover {
  color: var(--kb-text);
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
  grid-template-columns: 240px minmax(0, 1fr) 280px;
  min-height: 420px;
}

.kb-tree-pane {
  padding: 16px;
  border-right: 1px solid var(--kb-border);
}

.kb-tree-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 0 12px;
}

.kb-tree-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 0 0 12px;
}

.kb-tree-empty {
  padding: 24px 0;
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

.kb-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.kb-main-head {
  padding: 16px 20px;
}

.kb-main-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--kb-text);
}

.kb-main-sub {
  margin-top: 4px;
  font-size: 13px;
  color: var(--kb-muted);
}

.kb-doc-cell {
  min-width: 0;
}

.kb-doc-title {
  font-size: 14px;
  font-weight: 500;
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
  font-size: 15px;
  font-weight: 600;
  color: var(--kb-text);
}

.kb-summary {
  display: block;
  margin: 12px 0 8px;
  font-size: 14px;
  line-height: 22px;
  color: var(--kb-text);
}

.kb-side-meta {
  display: block;
  font-size: 12px;
  line-height: 18px;
  color: var(--kb-muted);
}

.kb-side-actions {
  width: 100%;
  margin: 16px 0 12px;
}

.kb-side-note {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  line-height: 18px;
  color: var(--kb-muted);
}

.kb-space-desc {
  margin-bottom: 12px;
  font-size: 13px;
  line-height: 20px;
  color: var(--kb-muted);
}

.kb-detail-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
  color: var(--kb-muted);
}

.kb-detail-row b {
  font-weight: 500;
  color: var(--kb-text);
}

.kb-preview-error {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--kb-muted);
}

.kb-grant-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.kb-grant-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kb-grant-role {
  flex: 1;
}

.kb-grant-level {
  width: 120px;
}

.kb-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 360px;
}

.kb-upload-input {
  display: none;
}

.kb-divider {
  margin: 16px 0;
}

.kb-perm-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--kb-muted);
}

.kb-perm-value {
  color: var(--kb-text);
}

@media (max-width: 1100px) {
  .kb-workspace {
    grid-template-columns: 200px minmax(0, 1fr);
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
