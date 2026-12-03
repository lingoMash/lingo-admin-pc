<script setup lang="ts">
import { useBoolean } from '@/hooks'
import {
  fetchPrompt,
  fetchPromptVersions,
  promotePromptRelease,
  rollbackPromptRelease,
  startPromptRelease,
  stopPromptRelease,
} from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { bool: submitting, setTrue: startSubmit, setFalse: endSubmit } = useBoolean(false)

const promptId = ref('')
const promptName = ref('')
const prompt = ref<Entity.Prompt | null>(null)
const versions = ref<Entity.PromptVersion[]>([])
const form = reactive<{
  targetVersionNo: number | null
  baselineVersionNo: number | null
  percent: number
}>({
  targetVersionNo: null,
  baselineVersionNo: null,
  percent: 10,
})

const versionOptions = computed(() =>
  versions.value
    .filter(version => version.action !== 'delete')
    .map(version => ({ label: `v${version.versionNo}`, value: version.versionNo })),
)

/** 进行中的灰度；没有时返回 null。 */
const active = computed(() => {
  const value = prompt.value
  if (!value || value.releaseVersionNo == null || value.releasePercent < 1)
    return null
  return {
    target: value.releaseVersionNo,
    baseline: value.releaseBaselineVersionNo,
    percent: value.releasePercent,
  }
})

async function open(id: string, name: string) {
  promptId.value = id
  promptName.value = name
  prompt.value = null
  versions.value = []
  showModal()
  await reload()
}

defineExpose({ open })

async function reload() {
  startLoading()
  try {
    const [detail, versionRes] = await Promise.all([
      fetchPrompt(promptId.value),
      fetchPromptVersions(promptId.value),
    ])
    if (detail.isSuccess && detail.data)
      prompt.value = detail.data
    if (versionRes.isSuccess)
      versions.value = versionRes.data ?? []
    const current = active.value
    form.targetVersionNo = current?.target ?? prompt.value?.versionNo ?? versionOptions.value[0]?.value ?? null
    form.baselineVersionNo = current?.baseline ?? null
    form.percent = current?.percent ?? 10
  }
  finally {
    endLoading()
  }
}

async function submit() {
  if (!form.targetVersionNo || form.percent < 1 || form.percent > 99) {
    window.$message.error($t('system.prompt.releaseInvalid'))
    return
  }
  startSubmit()
  try {
    const res = await startPromptRelease(promptId.value, {
      versionNo: form.targetVersionNo,
      baselineVersionNo: form.baselineVersionNo ?? undefined,
      percent: form.percent,
    })
    if (res.isSuccess) {
      window.$message.success($t('system.prompt.releaseStartSuccess'))
      emit('success')
      await reload()
    }
  }
  finally {
    endSubmit()
  }
}

async function runAction(action: 'stop' | 'promote' | 'rollback') {
  startSubmit()
  try {
    const res = action === 'stop'
      ? await stopPromptRelease(promptId.value)
      : action === 'promote'
        ? await promotePromptRelease(promptId.value)
        : await rollbackPromptRelease(promptId.value)
    if (res.isSuccess) {
      const message = action === 'stop'
        ? 'releaseStopSuccess'
        : action === 'promote' ? 'releasePromoteSuccess' : 'releaseRollbackSuccess'
      window.$message.success($t(`system.prompt.${message}`))
      emit('success')
      await reload()
    }
  }
  finally {
    endSubmit()
  }
}

function confirmStop() {
  window.$dialog.warning({
    title: $t('system.prompt.releaseStop'),
    content: $t('system.prompt.releaseStopConfirm'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: () => runAction('stop'),
  })
}

function confirmPromote() {
  const current = active.value
  if (!current)
    return
  window.$dialog.warning({
    title: $t('system.prompt.releasePromote'),
    content: $t('system.prompt.releasePromoteConfirm', { version: current.target }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: () => runAction('promote'),
  })
}

function confirmRollback() {
  const current = active.value
  if (!current)
    return
  window.$dialog.warning({
    title: $t('system.prompt.releaseRollback'),
    content: $t('system.prompt.releaseRollbackConfirm', { version: current.baseline ?? '-' }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: () => runAction('rollback'),
  })
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    preset="card"
    :title="$t('system.prompt.releaseTitle')"
    class="w-640px"
    :segmented="{ content: true, action: true }"
  >
    <n-spin :show="loading">
      <n-text depth="3" class="mb-3 block">
        {{ promptName }}
      </n-text>
      <n-alert v-if="active" type="warning" :show-icon="true" class="mb-3">
        {{ $t('system.prompt.releaseActive', { version: active.target, baseline: active.baseline ?? '-', percent: active.percent }) }}
      </n-alert>
      <n-alert v-else type="default" :show-icon="false" class="mb-3">
        {{ $t('system.prompt.releaseNone') }}
      </n-alert>

      <n-form label-placement="left" :label-width="90">
        <n-form-item :label="$t('system.prompt.releaseTarget')">
          <n-select
            v-model:value="form.targetVersionNo"
            :options="versionOptions"
            :placeholder="$t('system.prompt.releaseTargetPlaceholder')"
          />
        </n-form-item>
        <n-form-item :label="$t('system.prompt.releaseBaseline')">
          <n-select
            v-model:value="form.baselineVersionNo"
            :options="versionOptions"
            clearable
            :placeholder="$t('system.prompt.releaseBaselineAuto')"
          />
        </n-form-item>
        <n-form-item :label="$t('system.prompt.releasePercent')">
          <n-slider v-model:value="form.percent" :min="1" :max="99" :step="1" />
          <n-input-number
            v-model:value="form.percent"
            :min="1"
            :max="99"
            size="small"
            class="ml-3 w-100px"
          >
            <template #suffix>
              %
            </template>
          </n-input-number>
        </n-form-item>
      </n-form>
      <n-text depth="3" class="text-xs">
        {{ $t('system.prompt.releasePercentTip') }}
      </n-text>
    </n-spin>
    <template #action>
      <n-space justify="end">
        <n-button @click="hiddenModal">
          {{ $t('common.close') }}
        </n-button>
        <n-button type="primary" secondary :loading="submitting" @click="submit">
          {{ active ? $t('system.prompt.releaseUpdate') : $t('system.prompt.releaseStart') }}
        </n-button>
        <template v-if="active">
          <n-button :loading="submitting" @click="confirmStop">
            {{ $t('system.prompt.releaseStop') }}
          </n-button>
          <n-button type="error" secondary :loading="submitting" @click="confirmRollback">
            {{ $t('system.prompt.releaseRollback') }}
          </n-button>
          <n-button type="primary" :loading="submitting" @click="confirmPromote">
            {{ $t('system.prompt.releasePromote') }}
          </n-button>
        </template>
      </n-space>
    </template>
  </n-modal>
</template>
