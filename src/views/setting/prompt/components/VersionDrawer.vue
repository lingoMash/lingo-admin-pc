<script setup lang="ts">
import { useBoolean } from '@/hooks'
import { fetchPromptVersions, rollbackPrompt } from '@/service'
import { formatDateTime } from '@/utils/date'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { bool: drawerVisible, setTrue: showDrawer, setFalse: hiddenDrawer } = useBoolean(false)
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { bool: rolling, setTrue: startRolling, setFalse: endRolling } = useBoolean(false)

const promptId = ref('')
const promptName = ref('')
const versions = ref<Entity.PromptVersion[]>([])

async function open(id: string, name: string) {
  promptId.value = id
  promptName.value = name
  versions.value = []
  showDrawer()
  await reload()
}

defineExpose({ open })

async function reload() {
  startLoading()
  try {
    const res = await fetchPromptVersions(promptId.value)
    if (res.isSuccess)
      versions.value = res.data ?? []
  }
  finally {
    endLoading()
  }
}

async function handleRollback(version: Entity.PromptVersion) {
  startRolling()
  try {
    const res = await rollbackPrompt(promptId.value, version.versionNo)
    if (res.isSuccess) {
      window.$message.success($t('system.prompt.rollbackSuccess'))
      emit('success')
      await reload()
    }
  }
  finally {
    endRolling()
  }
}

function actionType(action: string) {
  switch (action) {
    case 'create': return 'success'
    case 'rollback': return 'warning'
    case 'delete': return 'error'
    default: return 'info'
  }
}

function actionLabel(action: string) {
  switch (action) {
    case 'create': return $t('system.prompt.actionCreate')
    case 'rollback': return $t('system.prompt.actionRollback')
    case 'delete': return $t('system.prompt.actionDelete')
    default: return $t('system.prompt.actionUpdate')
  }
}
</script>

<template>
  <n-drawer v-model:show="drawerVisible" :width="720" placement="right">
    <n-drawer-content :title="$t('system.prompt.versionTitle')" closable>
      <n-text depth="3" class="mb-3 block">
        {{ promptName }}
      </n-text>
      <n-spin :show="loading">
        <n-empty v-if="versions.length === 0" :description="$t('common.noData')" />
        <n-timeline v-else>
          <n-timeline-item
            v-for="version in versions"
            :key="version.id"
            :type="actionType(version.action)"
            :title="`v${version.versionNo} · ${actionLabel(version.action)}`"
            :time="formatDateTime(version.createdAt)"
          >
            <n-flex align="center" class="mb-2">
              <n-tag :type="actionType(version.action)" size="small">
                {{ actionLabel(version.action) }}
              </n-tag>
              <n-text depth="3" class="text-xs">
                {{ $t('system.prompt.operator') }}: {{ version.operatorUserId || '-' }}
              </n-text>
              <n-text v-if="version.remark" depth="3" class="text-xs">
                {{ version.remark }}
              </n-text>
            </n-flex>
            <n-collapse>
              <n-collapse-item :title="$t('system.prompt.snapshot')" :name="version.id">
                <n-descriptions :column="1" label-placement="left" size="small" bordered>
                  <n-descriptions-item :label="$t('system.prompt.systemContent')">
                    <pre class="version-content">{{ version.snapshot.systemContent || $t('system.prompt.previewEmpty') }}</pre>
                  </n-descriptions-item>
                  <n-descriptions-item :label="$t('system.prompt.userContent')">
                    <pre class="version-content">{{ version.snapshot.userContent || $t('system.prompt.previewEmpty') }}</pre>
                  </n-descriptions-item>
                  <n-descriptions-item :label="$t('system.prompt.customVariables')">
                    {{ Object.keys(version.snapshot.customVariables || {}).join(', ') || '-' }}
                  </n-descriptions-item>
                  <n-descriptions-item :label="$t('system.prompt.toolMode')">
                    {{ (version.snapshot.toolMode ?? 'auto') === 'none' ? $t('system.prompt.toolModeNone') : $t('system.prompt.toolModeAuto') }}
                  </n-descriptions-item>
                  <n-descriptions-item :label="$t('system.prompt.outputSchema')">
                    {{ version.snapshot.outputSchema ? $t('system.prompt.contractEnabled') : $t('system.prompt.contractDisabled') }}
                  </n-descriptions-item>
                </n-descriptions>
              </n-collapse-item>
            </n-collapse>
            <template v-if="version.action !== 'create' && version.action !== 'delete'">
              <n-popconfirm @positive-click="handleRollback(version)">
                {{ $t('system.prompt.rollbackConfirm', { version: version.versionNo }) }}
                <template #trigger>
                  <n-button size="tiny" :loading="rolling" class="mt-2">
                    {{ $t('system.prompt.rollback') }}
                  </n-button>
                </template>
              </n-popconfirm>
            </template>
          </n-timeline-item>
        </n-timeline>
      </n-spin>
      <template #footer>
        <n-space justify="end">
          <n-button @click="hiddenDrawer">
            {{ $t('common.close') }}
          </n-button>
        </n-space>
      </template>
    </n-drawer-content>
  </n-drawer>
</template>

<style scoped>
.version-content {
  margin: 0;
  max-height: 160px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
}
</style>
