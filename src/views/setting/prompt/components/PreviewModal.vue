<script setup lang="ts">
import type { PromptPreviewPayload } from '@/service'
import { useBoolean } from '@/hooks'
import { previewPrompt } from '@/service'
import { $t } from '@/utils/i18n'

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const title = ref('')
const result = ref<Entity.PromptPreview | null>(null)

async function open(payload: PromptPreviewPayload, name: string) {
  title.value = name
  result.value = null
  showModal()
  startLoading()
  try {
    const res = await previewPrompt(payload)
    if (res.isSuccess)
      result.value = res.data
  }
  finally {
    endLoading()
  }
}

defineExpose({ open })

function closeModal() {
  hiddenModal()
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    preset="card"
    :title="$t('system.prompt.previewTitle')"
    class="w-900px"
    :segmented="{ content: true, action: true }"
  >
    <n-spin :show="loading">
      <n-h3 prefix="bar">
        {{ title || $t('system.prompt.unnamed') }}
      </n-h3>
      <template v-if="result">
        <n-flex align="center" class="mb-2">
          <n-tag type="info" size="small">
            {{ $t('system.prompt.previewTokens', { system: result.systemTokens, user: result.userTokens }) }}
          </n-tag>
          <n-tag :type="result.toolMode === 'none' ? 'warning' : 'default'" size="small">
            {{ result.toolMode === 'none' ? $t('system.prompt.toolModeNone') : $t('system.prompt.toolModeAuto') }}
          </n-tag>
          <n-tag :type="result.outputSchema ? 'success' : 'default'" size="small">
            {{ result.outputSchema ? $t('system.prompt.contractEnabled') : $t('system.prompt.contractDisabled') }}
          </n-tag>
        </n-flex>
        <template v-if="result.outputSchema">
          <n-divider title-placement="left">
            {{ $t('system.prompt.outputSchema') }}
          </n-divider>
          <pre class="prompt-preview">{{ JSON.stringify(result.outputSchema, null, 2) }}</pre>
        </template>
        <n-divider title-placement="left">
          {{ $t('system.prompt.previewSystem') }}
        </n-divider>
        <pre class="prompt-preview">{{ result.system || $t('system.prompt.previewEmpty') }}</pre>
        <n-divider title-placement="left">
          {{ $t('system.prompt.previewUser') }}
        </n-divider>
        <pre class="prompt-preview">{{ result.user || $t('system.prompt.previewEmpty') }}</pre>
        <n-divider title-placement="left">
          {{ $t('system.prompt.previewVariables') }}
        </n-divider>
        <n-data-table
          size="small"
          :bordered="false"
          :single-line="false"
          :columns="[
            { title: $t('system.prompt.variableKey'), key: 'name', width: 180 },
            { title: $t('system.prompt.variableValue'), key: 'value', ellipsis: { tooltip: true } },
          ]"
          :data="result.variables"
        />
      </template>
    </n-spin>
    <template #action>
      <n-space justify="center">
        <n-button @click="closeModal">
          {{ $t('common.close') }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
.prompt-preview {
  margin: 0;
  padding: 12px;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  background: #fafafc;
  border: 1px solid #efeff5;
  border-radius: 3px;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
}
</style>
