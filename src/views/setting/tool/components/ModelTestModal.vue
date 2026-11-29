<script setup lang="ts">
import type { LlmStatus, LlmTestResult } from '@/service'
import { fetchLlmStatus, testLlm } from '@/service'
import { $t } from '@/utils/i18n'
import {
  NAlert,
  NButton,
  NDescriptions,
  NDescriptionsItem,
  NFlex,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSpin,
  NTag,
} from 'naive-ui'

const show = defineModel<boolean>('show', { default: false })

const statusLoading = ref(false)
const status = ref<LlmStatus | null>(null)
const testing = ref(false)
const prompt = ref('')
const system = ref('')
const model = ref('')
const result = ref<LlmTestResult | null>(null)

const toolCallText = computed(() =>
  result.value?.toolCalls.length ? JSON.stringify(result.value.toolCalls, null, 2) : '',
)

watch(show, (visible) => {
  if (!visible)
    return
  result.value = null
  void loadStatus()
})

/** 状态查询失败由统一请求层提示，弹窗保留表单但禁用测试 */
async function loadStatus() {
  statusLoading.value = true
  try {
    const res = await fetchLlmStatus()
    if (res.isSuccess)
      status.value = res.data
  }
  finally {
    statusLoading.value = false
  }
}

async function runTest() {
  const content = prompt.value.trim()
  if (!content) {
    window.$message.warning($t('system.llm.emptyPrompt'))
    return
  }
  testing.value = true
  try {
    const res = await testLlm({
      prompt: content,
      system: system.value.trim() || undefined,
      model: model.value.trim() || undefined,
    })
    if (res.isSuccess)
      result.value = res.data
  }
  finally {
    testing.value = false
  }
}
</script>

<template>
  <NModal
    v-model:show="show"
    preset="card"
    style="width: 760px"
    :mask-closable="!testing"
    :title="$t('system.llm.testTitle')"
  >
    <NSpin :show="statusLoading">
      <NDescriptions v-if="status" :column="3" bordered size="small" label-placement="left">
        <NDescriptionsItem :label="$t('system.llm.status')">
          <NTag :type="status.enabled ? 'success' : 'warning'" size="small">
            {{ status.enabled ? $t('system.llm.enabled') : $t('system.llm.disabled') }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('system.llm.provider')">
          {{ status.provider || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('system.llm.model')">
          {{ status.model || '-' }}
        </NDescriptionsItem>
      </NDescriptions>
      <NAlert v-if="status && !status.enabled" class="mt-3" type="warning" :bordered="false">
        {{ $t('system.llm.disabledTip') }}
      </NAlert>
    </NSpin>

    <NForm class="mt-4" label-placement="top" @submit.prevent>
      <NFormItem :label="$t('system.llm.prompt')" required>
        <NInput
          v-model:value="prompt"
          type="textarea"
          :autosize="{ minRows: 4, maxRows: 10 }"
          :placeholder="$t('system.llm.promptPlaceholder')"
        />
      </NFormItem>
      <NFlex :size="12">
        <NFormItem class="min-w-0 flex-1" :label="$t('system.llm.system')">
          <NInput
            v-model:value="system"
            :placeholder="$t('system.llm.systemPlaceholder')"
          />
        </NFormItem>
        <NFormItem class="min-w-0 flex-1" :label="$t('system.llm.modelOverride')">
          <NInput
            v-model:value="model"
            :placeholder="status?.model || $t('system.llm.modelPlaceholder')"
          />
        </NFormItem>
      </NFlex>
    </NForm>

    <template v-if="result">
      <div class="result-title">
        {{ $t('system.llm.result') }}
      </div>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem :label="$t('system.llm.provider')">
          {{ result.provider }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('system.llm.model')">
          {{ result.model }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('system.llm.finishReason')">
          {{ result.finishReason || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem :label="$t('system.llm.usage')">
          {{ $t('system.llm.usageValue', { input: result.usage.input, output: result.usage.output, total: result.usage.total }) }}
        </NDescriptionsItem>
      </NDescriptions>

      <NForm class="mt-3" label-placement="top">
        <NFormItem :label="$t('system.llm.content')">
          <NInput
            :value="result.content"
            type="textarea"
            readonly
            :autosize="{ minRows: 4, maxRows: 10 }"
          />
        </NFormItem>
        <NFormItem v-if="result.reasoning" :label="$t('system.llm.reasoning')">
          <NInput
            :value="result.reasoning"
            type="textarea"
            readonly
            :autosize="{ minRows: 3, maxRows: 8 }"
          />
        </NFormItem>
        <NFormItem v-if="toolCallText" :label="$t('system.llm.toolCalls')">
          <NInput
            :value="toolCallText"
            type="textarea"
            readonly
            :autosize="{ minRows: 4, maxRows: 10 }"
          />
        </NFormItem>
      </NForm>
    </template>

    <template #footer>
      <NFlex justify="end">
        <NButton @click="show = false">
          {{ $t('common.close') }}
        </NButton>
        <NButton type="primary" :loading="testing" :disabled="status?.enabled === false" @click="runTest">
          {{ $t('system.llm.run') }}
        </NButton>
      </NFlex>
    </template>
  </NModal>
</template>

<style scoped>
.result-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 500;
}
</style>
