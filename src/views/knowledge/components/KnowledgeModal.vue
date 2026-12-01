<script setup lang="ts">
import type { FormInst, FormItemRule } from 'naive-ui'
import type { KbSpaceCreatePayload, KbSpaceType } from '@/service'
import { fetchDepts } from '@/service'
import { useThemeVars } from 'naive-ui'

const props = defineProps<{
  /** 是否具备空间管理工具：个人库自助创建不受限 */
  canManage: boolean
}>()

const emit = defineEmits<{
  success: [payload: KbSpaceCreatePayload]
}>()

const { t } = useI18n()
const show = ref(false)
const submitting = ref(false)
const formRef = ref<FormInst>()
const themeVars = useThemeVars()
const deptOptions = ref<Array<{ label: string, key: string, children?: any[] }>>([])

function createForm(): KbSpaceCreatePayload {
  return {
    name: '',
    spaceType: 'personal',
    deptId: null,
    description: '',
  }
}

const form = ref<KbSpaceCreatePayload>(createForm())

const rules = computed<Record<string, FormItemRule | FormItemRule[]>>(() => ({
  name: {
    required: true,
    message: t('knowledge.spaceNameRequired'),
    trigger: ['input', 'blur'],
  },
  description: {
    required: true,
    whitespace: true,
    message: t('knowledge.spaceDescriptionRequired'),
    trigger: ['input', 'blur'],
  },
}))

const visibilityOptions = computed<Array<{ value: KbSpaceType, label: string, desc: string, disabled: boolean }>>(() => [
  {
    value: 'personal',
    label: t('knowledge.spaceTypePersonal'),
    desc: t('knowledge.spaceTypePersonalDesc'),
    disabled: false,
  },
  {
    value: 'department',
    label: t('knowledge.spaceTypeDepartment'),
    desc: t('knowledge.spaceTypeDepartmentDesc'),
    disabled: !props.canManage,
  },
  {
    value: 'company',
    label: t('knowledge.spaceTypeCompany'),
    desc: t('knowledge.spaceTypeCompanyDesc'),
    disabled: !props.canManage,
  },
])

const preview = computed(() => {
  const scope = form.value.spaceType === 'personal'
    ? t('knowledge.spaceTypePersonalDesc')
    : form.value.spaceType === 'department'
      ? t('knowledge.spaceTypeDepartmentDesc')
      : t('knowledge.spaceTypeCompanyDesc')
  return {
    scope,
    note: form.value.spaceType === 'personal'
      ? t('knowledge.spacePersonalNote')
      : t('knowledge.spaceGrantNote'),
  }
})

const modalStyle = computed<Record<string, string>>(() => ({
  '--kb-primary': themeVars.value.primaryColor,
  '--kb-primary-soft': `color-mix(in srgb, ${themeVars.value.primaryColor} 12%, transparent)`,
  '--kb-border': themeVars.value.borderColor,
  '--kb-bg': themeVars.value.actionColor,
  '--kb-muted': themeVars.value.textColor3,
  'width': '760px',
  'maxWidth': 'calc(100vw - 32px)',
}))

async function loadDepts() {
  if (!props.canManage)
    return
  const res = await fetchDepts()
  if (res.isSuccess)
    deptOptions.value = toOptions(res.data ?? [])
}

function toOptions(nodes: Entity.Dept[]): Array<{ label: string, key: string, children?: any[] }> {
  return nodes.map(node => ({
    label: node.name,
    key: node.id,
    ...(node.children?.length ? { children: toOptions(node.children) } : {}),
  }))
}

async function open() {
  form.value = createForm()
  show.value = true
  void loadDepts()
  nextTick(() => formRef.value?.restoreValidation())
}

function close() {
  show.value = false
}

function onVisibility(value: KbSpaceType) {
  const option = visibilityOptions.value.find(item => item.value === value)
  if (option?.disabled)
    return
  form.value.spaceType = value
  if (value !== 'department')
    form.value.deptId = null
}

async function submit() {
  try {
    await formRef.value?.validate()
  }
  catch {
    return
  }
  if (form.value.spaceType === 'department' && !form.value.deptId) {
    window.$message.warning(t('knowledge.spaceDeptRequired'))
    return
  }
  submitting.value = true
  try {
    emit('success', {
      ...form.value,
      name: form.value.name.trim(),
      description: form.value.description?.trim() || null,
    })
    close()
  }
  finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<template>
  <n-modal
    v-model:show="show"
    preset="card"
    :title="t('knowledge.createSpace')"
    :mask-closable="false"
    :segmented="{ content: true, action: true }"
    :style="modalStyle"
  >
    <div class="kb-modal-body">
      <div class="kb-modal-form">
        <p class="kb-modal-sub">
          {{ t('knowledge.spaceScopeHint') }}
        </p>
        <n-form
          ref="formRef"
          :model="form"
          :rules="rules"
          label-placement="top"
        >
          <n-form-item :label="t('knowledge.spaceName')" path="name">
            <n-input v-model:value="form.name" :placeholder="t('knowledge.spaceNamePlaceholder')" :maxlength="128" />
          </n-form-item>
          <n-form-item :label="t('knowledge.spaceDescription')" path="description">
            <n-input
              v-model:value="form.description"
              type="textarea"
              :maxlength="1000"
              show-count
              :autosize="{ minRows: 3, maxRows: 4 }"
              :placeholder="t('knowledge.spaceDescriptionPlaceholder')"
            />
          </n-form-item>
          <n-form-item :label="t('knowledge.spaceType')">
            <div class="kb-scope-grid">
              <button
                v-for="item in visibilityOptions"
                :key="item.value"
                type="button"
                class="kb-scope-card"
                :class="{ active: form.spaceType === item.value, disabled: item.disabled }"
                :disabled="item.disabled"
                @click="onVisibility(item.value)"
              >
                <span class="kb-scope-top">
                  <span class="kb-radio" :class="{ active: form.spaceType === item.value }" />
                  <span class="kb-scope-title">{{ item.label }}</span>
                </span>
                <span class="kb-scope-desc">{{ item.desc }}</span>
              </button>
            </div>
          </n-form-item>
          <n-form-item v-if="form.spaceType === 'department'" :label="t('knowledge.spaceDept')">
            <n-tree-select
              v-model:value="form.deptId"
              :options="deptOptions"
              filterable
              clearable
              :placeholder="t('knowledge.spaceDeptPlaceholder')"
            />
          </n-form-item>
        </n-form>
      </div>
      <aside class="kb-preview">
        <div class="kb-preview-head">
          <span class="kb-preview-title">{{ t('knowledge.spacePreview') }}</span>
          <n-tag size="small" :bordered="false" type="success">
            {{ form.spaceType === 'personal' ? t('knowledge.spaceTypePersonal') : form.spaceType === 'department' ? t('knowledge.spaceTypeDepartment') : t('knowledge.spaceTypeCompany') }}
          </n-tag>
        </div>
        <div class="kb-preview-row">
          <span>{{ t('knowledge.spaceVisibleRange') }}</span><b>{{ preview.scope }}</b>
        </div>
        <div class="kb-preview-row">
          <span>{{ t('knowledge.spaceReadTool') }}</span><b>kb.read</b>
        </div>
        <div class="kb-preview-row">
          <span>{{ t('knowledge.spaceAskTool') }}</span><b>kb.ask</b>
        </div>
        <n-divider style="margin: 16px 0" />
        <n-text depth="3" class="kb-preview-note">
          {{ preview.note }}
        </n-text>
      </aside>
    </div>
    <template #action>
      <n-space justify="end">
        <n-button @click="close">
          {{ t('common.cancel') }}
        </n-button>
        <n-button type="primary" :loading="submitting" @click="submit">
          {{ t('knowledge.spaceCreate') }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
.kb-modal-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 240px;
  gap: 20px;
}

.kb-modal-sub {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 20px;
  color: var(--kb-muted);
}

.kb-scope-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
}

.kb-scope-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border: 1px solid var(--kb-border);
  border-radius: 3px;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.kb-scope-card.active {
  border-color: var(--kb-primary);
  background: var(--kb-primary-soft);
}

.kb-scope-card.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.kb-scope-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.kb-radio {
  display: inline-block;
  flex: none;
  width: 14px;
  height: 14px;
  border: 1px solid var(--kb-border);
  border-radius: 50%;
  background: var(--kb-bg);
}

.kb-radio.active {
  border-color: var(--kb-primary);
  background: var(--kb-primary);
  box-shadow: inset 0 0 0 3px var(--kb-bg);
}

.kb-scope-title {
  font-size: 14px;
  font-weight: 500;
}

.kb-scope-card.active .kb-scope-title {
  color: var(--kb-primary);
}

.kb-scope-desc {
  font-size: 13px;
  line-height: 18px;
  color: var(--kb-muted);
}

.kb-scope-card.active .kb-scope-desc {
  color: var(--kb-primary);
}

.kb-preview {
  align-self: start;
  padding: 16px;
  border-radius: 3px;
  background: var(--kb-bg);
}

.kb-preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.kb-preview-title {
  font-size: 15px;
  font-weight: 600;
}

.kb-preview-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  font-size: 13px;
  color: var(--kb-muted);
}

.kb-preview-row b {
  font-weight: 500;
  color: inherit;
  text-align: right;
}

.kb-preview-note {
  font-size: 12px;
  line-height: 18px;
}

@media (max-width: 720px) {
  .kb-modal-body {
    grid-template-columns: 1fr;
  }

  .kb-scope-grid {
    grid-template-columns: 1fr;
  }
}
</style>
