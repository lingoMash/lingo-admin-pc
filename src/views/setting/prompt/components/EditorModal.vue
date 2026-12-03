<script setup lang="ts">
import type { FormItemRule } from 'naive-ui'
import type { PromptPreviewPayload } from '@/service'
import { useBoolean } from '@/hooks'
import { createPrompt, fetchPrompt, fetchPromptVariables, updatePrompt } from '@/service'
import { $t } from '@/utils/i18n'
import PreviewModal from './PreviewModal.vue'

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startSubmit, setFalse: endSubmit } = useBoolean(false)
const { bool: detailLoading, setTrue: startDetail, setFalse: endDetail } = useBoolean(false)

interface CustomVariable {
  key: string
  value: string
}

interface PromptForm {
  id?: string
  code: string
  name: string
  description: string
  systemContent: string
  userContent: string
  status: 0 | 1
  versionNo: number
  customVariables: CustomVariable[]
  toolMode: 'auto' | 'none'
  outputSchemaText: string
}

const formDefault: PromptForm = {
  code: '',
  name: '',
  description: '',
  systemContent: '',
  userContent: '',
  status: 1,
  versionNo: 1,
  customVariables: [],
  toolMode: 'auto',
  outputSchemaText: '',
}

const formModel = ref<PromptForm>({ ...formDefault, customVariables: [] })
const activeTab = ref<'system' | 'user'>('system')
const builtinVariables = ref<Entity.PromptVariable[]>([])
const systemWrap = ref<HTMLElement>()
const userWrap = ref<HTMLElement>()
const previewRef = ref<InstanceType<typeof PreviewModal>>()
const formRef = ref()

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => $t(modalType.value === 'add' ? 'system.prompt.addTitle' : 'system.prompt.editTitle'))

const systemMax = 8000
const userMax = 4000

const customKeyRule = /^[a-z][a-z0-9_]*$/

const toolModeOptions = computed(() => [
  { label: $t('system.prompt.toolModeAuto'), value: 'auto' },
  { label: $t('system.prompt.toolModeNone'), value: 'none' },
])

/**
 * 解析输出 Schema：空文本表示不校验；非法 JSON 或非对象返回 undefined。
 */
function parseOutputSchema(): Record<string, any> | null | undefined {
  const text = formModel.value.outputSchemaText.trim()
  if (!text)
    return null
  try {
    const parsed = JSON.parse(text)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      window.$message.error($t('system.prompt.outputSchemaObject'))
      return undefined
    }
    return parsed
  }
  catch {
    window.$message.error($t('system.prompt.outputSchemaInvalid'))
    return undefined
  }
}

function formatOutputSchema() {
  const text = formModel.value.outputSchemaText.trim()
  if (!text)
    return
  try {
    formModel.value.outputSchemaText = JSON.stringify(JSON.parse(text), null, 2)
  }
  catch {
    window.$message.error($t('system.prompt.outputSchemaInvalid'))
  }
}

function toForm(prompt: Entity.Prompt): PromptForm {
  return {
    id: prompt.id,
    code: prompt.code,
    name: prompt.name,
    description: prompt.description ?? '',
    systemContent: prompt.systemContent,
    userContent: prompt.userContent,
    status: prompt.status,
    versionNo: prompt.versionNo,
    customVariables: Object.entries(prompt.customVariables ?? {}).map(([key, value]) => ({ key, value })),
    toolMode: prompt.toolMode ?? 'auto',
    outputSchemaText: prompt.outputSchema ? JSON.stringify(prompt.outputSchema, null, 2) : '',
  }
}

function openModal(type: ModalType = 'add', row?: Entity.PromptSummary) {
  modalType.value = type
  activeTab.value = 'system'
  if (type === 'edit' && row) {
    formModel.value = { ...formDefault, id: row.id, code: row.code, name: row.name, customVariables: [] }
    startDetail()
    fetchPrompt(row.id)
      .then((res) => {
        if (res.isSuccess && res.data)
          formModel.value = toForm(res.data)
      })
      .finally(endDetail)
  }
  else {
    formModel.value = { ...formDefault, customVariables: [] }
  }
  loadVariables()
  showModal()
}

defineExpose({ openModal })

async function loadVariables() {
  if (builtinVariables.value.length > 0)
    return
  const res = await fetchPromptVariables()
  if (res.isSuccess)
    builtinVariables.value = res.data ?? []
}

function closeModal() {
  hiddenModal()
  endSubmit()
}

const rules: Record<string, FormItemRule | FormItemRule[]> = {
  code: [{
    required: true,
    message: $t('system.prompt.codeRequired'),
    trigger: ['input', 'blur'],
  }, {
    pattern: customKeyRule,
    message: $t('system.prompt.codeRule'),
    trigger: ['input', 'blur'],
  }],
  name: {
    required: true,
    message: $t('system.prompt.nameRequired'),
    trigger: ['input', 'blur'],
  },
}

const variableOptions = computed(() => {
  const builtin = builtinVariables.value.map(variable => ({
    label: `${variable.label} {{${variable.name}}}`,
    key: variable.name,
    disabled: activeTab.value === 'system' && !variable.systemAllowed,
  }))
  const custom = formModel.value.customVariables
    .filter(item => customKeyRule.test(item.key))
    .map(item => ({
      label: `{{custom.${item.key}}}`,
      key: `custom.${item.key}`,
    }))
  return [
    {
      type: 'group',
      label: $t('system.prompt.builtinVariables'),
      key: 'builtin',
      children: builtin,
    },
    {
      type: 'group',
      label: $t('system.prompt.customVariableGroup'),
      key: 'custom',
      children: custom.length > 0 ? custom : [{ label: $t('system.prompt.customVariableEmpty'), key: '__empty', disabled: true }],
    },
  ] as any[]
})

function insertVariable(name: string) {
  if (name === '__empty')
    return
  const token = `{{${name}}}`
  const wrapper = activeTab.value === 'system' ? systemWrap.value : userWrap.value
  const textarea = wrapper?.querySelector('textarea') as HTMLTextAreaElement | null
  const current = activeTab.value === 'system' ? formModel.value.systemContent : formModel.value.userContent
  const start = textarea?.selectionStart ?? current.length
  const end = textarea?.selectionEnd ?? current.length
  const next = current.slice(0, start) + token + current.slice(end)
  if (activeTab.value === 'system')
    formModel.value.systemContent = next
  else
    formModel.value.userContent = next
  nextTick(() => {
    textarea?.focus()
    const position = start + token.length
    textarea?.setSelectionRange(position, position)
  })
}

function addVariable() {
  formModel.value.customVariables.push({ key: '', value: '' })
}

function removeVariable(index: number) {
  formModel.value.customVariables.splice(index, 1)
}

function collectCustomVariables(): Record<string, string> {
  const result: Record<string, string> = {}
  for (const item of formModel.value.customVariables) {
    const key = item.key.trim()
    if (key)
      result[key] = item.value.trim()
  }
  return result
}

function previewPayload(): PromptPreviewPayload | null {
  const outputSchema = parseOutputSchema()
  if (outputSchema === undefined)
    return null
  return {
    name: formModel.value.name.trim(),
    systemContent: formModel.value.systemContent,
    userContent: formModel.value.userContent,
    customVariables: collectCustomVariables(),
    outputSchema,
    toolMode: formModel.value.toolMode,
  }
}

async function preview() {
  const payload = previewPayload()
  if (!payload)
    return
  previewRef.value?.open(payload, formModel.value.name || $t('system.prompt.unnamed'))
}

async function submitModal() {
  await formRef.value?.validate()
  const invalid = formModel.value.customVariables.some(item => item.key.trim() && !customKeyRule.test(item.key.trim()))
  if (invalid) {
    window.$message.error($t('system.prompt.variableKeyRule'))
    return
  }
  const outputSchema = parseOutputSchema()
  if (outputSchema === undefined)
    return
  startSubmit()
  try {
    const res = modalType.value === 'add'
      ? await createPrompt({
          code: formModel.value.code.trim(),
          name: formModel.value.name.trim(),
          description: formModel.value.description.trim() || null,
          systemContent: formModel.value.systemContent,
          userContent: formModel.value.userContent,
          customVariables: collectCustomVariables(),
          outputSchema,
          toolMode: formModel.value.toolMode,
          status: formModel.value.status,
        })
      : await updatePrompt(formModel.value.id!, {
          name: formModel.value.name.trim(),
          description: formModel.value.description.trim() || null,
          systemContent: formModel.value.systemContent,
          userContent: formModel.value.userContent,
          customVariables: collectCustomVariables(),
          outputSchema,
          toolMode: formModel.value.toolMode,
          status: formModel.value.status,
          versionNo: formModel.value.versionNo,
        })

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.prompt.createSuccess' : 'system.prompt.updateSuccess'))
      emit('success')
      closeModal()
    }
  }
  finally {
    endSubmit()
  }
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    :mask-closable="false"
    preset="card"
    :title="modalTitle"
    class="w-1080px"
    :segmented="{ content: true, action: true }"
  >
    <n-spin :show="detailLoading">
      <n-form
        ref="formRef"
        :rules="rules"
        label-placement="left"
        :label-width="100"
        :model="formModel"
      >
        <n-grid :cols="2" :x-gap="18">
          <n-form-item-grid-item :span="1" :label="$t('system.prompt.name')" path="name">
            <n-input v-model:value="formModel.name" :maxlength="128" />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="1" :label="$t('system.prompt.code')" path="code">
            <n-input
              v-model:value="formModel.code"
              :maxlength="64"
              :disabled="modalType === 'edit'"
              :placeholder="$t('system.prompt.codeTip')"
            />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="2" :label="$t('system.prompt.description')" path="description">
            <n-input v-model:value="formModel.description" type="textarea" :maxlength="1000" :autosize="{ minRows: 2, maxRows: 4 }" />
          </n-form-item-grid-item>
          <n-form-item-grid-item :span="1" :label="$t('system.prompt.status')" path="status">
            <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0" />
          </n-form-item-grid-item>
        </n-grid>
      </n-form>

      <n-tabs v-model:value="activeTab" type="line" animated>
        <n-tab-pane name="system" :tab="$t('system.prompt.systemContent')">
          <div ref="systemWrap">
            <n-input
              v-model:value="formModel.systemContent"
              type="textarea"
              :maxlength="systemMax"
              show-count
              :autosize="{ minRows: 10, maxRows: 20 }"
              :placeholder="$t('system.prompt.systemPlaceholder')"
            />
          </div>
        </n-tab-pane>
        <n-tab-pane name="user" :tab="$t('system.prompt.userContent')">
          <div ref="userWrap">
            <n-input
              v-model:value="formModel.userContent"
              type="textarea"
              :maxlength="userMax"
              show-count
              :autosize="{ minRows: 10, maxRows: 20 }"
              :placeholder="$t('system.prompt.userPlaceholder')"
            />
          </div>
        </n-tab-pane>
      </n-tabs>

      <n-flex justify="space-between" align="center" class="mt-3">
        <n-dropdown trigger="click" :options="variableOptions" @select="insertVariable">
          <n-button size="small" dashed>
            <template #icon>
              <icon-park-outline-add-one />
            </template>
            {{ $t('system.prompt.insertVariable') }}
          </n-button>
        </n-dropdown>
        <n-text depth="3" class="text-xs">
          {{ $t('system.prompt.variableTip') }}
        </n-text>
      </n-flex>

      <n-divider />

      <n-flex justify="space-between" align="center" class="mb-2">
        <n-text strong>
          {{ $t('system.prompt.customVariables') }}
        </n-text>
        <n-button size="small" @click="addVariable">
          <template #icon>
            <icon-park-outline-add-one />
          </template>
          {{ $t('system.prompt.addVariable') }}
        </n-button>
      </n-flex>
      <n-empty v-if="formModel.customVariables.length === 0" :description="$t('system.prompt.customVariableEmpty')" size="small" />
      <n-space v-else vertical>
        <n-flex v-for="(item, index) in formModel.customVariables" :key="index" align="center">
          <n-input v-model:value="item.key" :maxlength="64" placeholder="product_name" style="width: 220px" />
          <n-input v-model:value="item.value" :maxlength="200" :placeholder="$t('system.prompt.variableValue')" />
          <n-button size="small" type="error" quaternary @click="removeVariable(index)">
            {{ $t('common.delete') }}
          </n-button>
        </n-flex>
      </n-space>

      <n-divider />

      <n-flex justify="space-between" align="center" class="mb-2">
        <n-text strong>
          {{ $t('system.prompt.outputContract') }}
        </n-text>
        <n-button size="small" @click="formatOutputSchema">
          {{ $t('system.prompt.formatJson') }}
        </n-button>
      </n-flex>
      <n-grid :cols="2" :x-gap="18">
        <n-form-item-grid-item :span="1" :label="$t('system.prompt.toolMode')">
          <n-select v-model:value="formModel.toolMode" :options="toolModeOptions" />
        </n-form-item-grid-item>
      </n-grid>
      <n-form-item :label="$t('system.prompt.outputSchema')" label-placement="top" :show-feedback="false">
        <n-input
          v-model:value="formModel.outputSchemaText"
          type="textarea"
          :autosize="{ minRows: 4, maxRows: 10 }"
          :placeholder="$t('system.prompt.outputSchemaPlaceholder')"
        />
      </n-form-item>
      <n-text depth="3" class="text-xs">
        {{ $t('system.prompt.outputSchemaTip') }}
      </n-text>
    </n-spin>
    <template #action>
      <n-space justify="center">
        <n-button @click="preview">
          {{ $t('system.prompt.preview') }}
        </n-button>
        <n-button @click="closeModal">
          {{ $t('common.cancel') }}
        </n-button>
        <n-button type="primary" :loading="submitLoading" @click="submitModal">
          {{ $t('common.submit') }}
        </n-button>
      </n-space>
    </template>
    <PreviewModal ref="previewRef" />
  </n-modal>
</template>
