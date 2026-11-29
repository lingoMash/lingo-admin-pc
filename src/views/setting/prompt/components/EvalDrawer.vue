<script setup lang="ts">
import { useBoolean } from '@/hooks'
import { evalPrompt, fetchPromptEvals } from '@/service'
import { formatDateTime } from '@/utils/date'
import { $t } from '@/utils/i18n'

const { bool: drawerVisible, setTrue: showDrawer, setFalse: hiddenDrawer } = useBoolean(false)
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { bool: running, setTrue: startRunning, setFalse: endRunning } = useBoolean(false)

const promptId = ref('')
const promptName = ref('')
const reports = ref<Entity.PromptEvalReport[]>([])

const latest = computed(() => reports.value[0] ?? null)

async function open(id: string, name: string) {
  promptId.value = id
  promptName.value = name
  reports.value = []
  showDrawer()
  await reload()
}

defineExpose({ open })

async function reload() {
  startLoading()
  try {
    const res = await fetchPromptEvals(promptId.value)
    if (res.isSuccess)
      reports.value = res.data ?? []
  }
  finally {
    endLoading()
  }
}

async function runEval() {
  startRunning()
  try {
    const res = await evalPrompt(promptId.value)
    if (res.isSuccess) {
      window.$message.success($t('system.prompt.evalDone'))
      await reload()
    }
  }
  finally {
    endRunning()
  }
}

function percent(value: number | null | undefined) {
  if (value === null || value === undefined)
    return '-'
  return `${(value * 100).toFixed(1)}%`
}

const columns = computed(() => [
  {
    title: $t('system.prompt.versionNo'),
    key: 'versionNo',
    width: 90,
    render: (row: Entity.PromptEvalReport) => `v${row.versionNo}`,
  },
  {
    title: $t('system.prompt.evalPassRate'),
    key: 'passRate',
    width: 110,
    render: (row: Entity.PromptEvalReport) => percent(row.passRate),
  },
  {
    title: $t('system.prompt.evalPassed'),
    key: 'passed',
    width: 110,
    render: (row: Entity.PromptEvalReport) => `${row.passed} / ${row.total}`,
  },
  {
    title: $t('system.prompt.evalBaseline'),
    key: 'baselinePassRate',
    width: 120,
    render: (row: Entity.PromptEvalReport) => percent(row.baselinePassRate),
  },
  {
    title: $t('system.prompt.evalModel'),
    key: 'model',
    ellipsis: { tooltip: true },
  },
  {
    title: $t('system.prompt.evalTime'),
    key: 'createdAt',
    width: 170,
    render: (row: Entity.PromptEvalReport) => formatDateTime(row.createdAt),
  },
])
</script>

<template>
  <n-drawer v-model:show="drawerVisible" :width="860" placement="right">
    <n-drawer-content :title="$t('system.prompt.evalTitle')" closable>
      <n-flex justify="space-between" align="center" class="mb-3">
        <n-text depth="3">
          {{ promptName }}
        </n-text>
        <n-popconfirm @positive-click="runEval">
          {{ $t('system.prompt.runEvalConfirm') }}
          <template #trigger>
            <n-button type="primary" size="small" :loading="running">
              {{ $t('system.prompt.runEval') }}
            </n-button>
          </template>
        </n-popconfirm>
      </n-flex>
      <n-spin :show="loading || running">
        <n-alert v-if="running" type="info" :show-icon="false" class="mb-3">
          {{ $t('system.prompt.evalRunning') }}
        </n-alert>
        <n-empty v-if="!latest" :description="$t('system.prompt.evalEmpty')" />
        <template v-else>
          <n-descriptions :column="3" label-placement="top" bordered size="small" class="mb-3">
            <n-descriptions-item :label="$t('system.prompt.evalPassRate')">
              {{ percent(latest.passRate) }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('system.prompt.evalPassed')">
              {{ latest.passed }} / {{ latest.total }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('system.prompt.evalBaseline')">
              {{ percent(latest.baselinePassRate) }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('system.prompt.evalTokens')">
              {{ latest.inputTokens }} / {{ latest.outputTokens }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('system.prompt.evalCost')">
              {{ latest.costMicros }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('system.prompt.evalModel')">
              {{ latest.provider }} / {{ latest.model }}
            </n-descriptions-item>
          </n-descriptions>
          <n-data-table
            size="small"
            :bordered="false"
            :single-line="false"
            :columns="columns"
            :data="reports"
          />
        </template>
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
