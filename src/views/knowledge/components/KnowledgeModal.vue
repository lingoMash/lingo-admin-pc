<script setup lang="ts">
import type { FormInst, FormItemRule } from 'naive-ui'
import type { KnowledgeDraft, SpaceType } from '../data'
import { useThemeVars } from 'naive-ui'

const emit = defineEmits<{
  success: [payload: KnowledgeDraft]
}>()

const show = ref(false)
const formRef = ref<FormInst>()
const themeVars = useThemeVars()

function createForm(): KnowledgeDraft {
  return {
    name: '',
    visibility: 'department',
    deptId: 12,
    description: '',
  }
}

const form = ref<KnowledgeDraft>(createForm())

const rules: Record<string, FormItemRule | FormItemRule[]> = {
  name: {
    required: true,
    message: '请输入知识库名称',
    trigger: ['input', 'blur'],
  },
}

const deptOptions = [
  {
    label: '售后部',
    key: 12,
    children: [
      { label: '一线支持', key: 121 },
      { label: '二线支持', key: 122 },
    ],
  },
  { label: '财务部', key: 13 },
  { label: '人事部', key: 14 },
]

const visibilityOptions: Array<{ value: SpaceType, label: string, desc: string }> = [
  { value: 'personal', label: '个人', desc: '仅自己可见' },
  { value: 'department', label: '部门', desc: '本部门及下级' },
  { value: 'company', label: '公司', desc: '全公司可见' },
]

const preview = computed(() => {
  if (form.value.visibility === 'personal') {
    return {
      tag: '仅自己',
      count: '1 人',
      scope: '仅自己',
      note: '个人库不会出现在部门与公司知识库列表中。',
    }
  }
  if (form.value.visibility === 'department') {
    return {
      tag: '部门可见',
      count: '12 人',
      scope: '售后部及下级',
      note: '创建后可在「权限设置」调整；目录只能收紧，不能放大。',
    }
  }
  return {
    tag: '公司可见',
    count: '286 人',
    scope: '全公司',
    note: '公司级知识库需要 kb.manage 权限，成员需具备 kb.ask 才能检索。',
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

function open() {
  form.value = createForm()
  show.value = true
  nextTick(() => formRef.value?.restoreValidation())
}

function close() {
  show.value = false
}

function onVisibility(value: SpaceType) {
  form.value.visibility = value
  if (value === 'department')
    form.value.deptId = form.value.deptId ?? 12
  else
    form.value.deptId = null
}

async function submit() {
  try {
    await formRef.value?.validate()
  }
  catch {
    return
  }
  emit('success', { ...form.value, name: form.value.name.trim() })
  close()
}

defineExpose({ open })
</script>

<template>
  <n-modal
    v-model:show="show"
    preset="card"
    title="新建知识库"
    :mask-closable="false"
    :segmented="{ content: true, action: true }"
    :style="modalStyle"
  >
    <div class="kb-modal-body">
      <div class="kb-modal-form">
        <p class="kb-modal-sub">
          可见范围决定谁能检索到这个库
        </p>
        <n-form
          ref="formRef"
          :model="form"
          :rules="rules"
          label-placement="top"
        >
          <n-form-item label="知识库名称" path="name">
            <n-input v-model:value="form.name" placeholder="例如：售后知识库" :maxlength="64" />
          </n-form-item>
          <n-form-item label="可见范围">
            <div class="kb-scope-grid">
              <button
                v-for="item in visibilityOptions"
                :key="item.value"
                type="button"
                class="kb-scope-card"
                :class="{ active: form.visibility === item.value }"
                @click="onVisibility(item.value)"
              >
                <span class="kb-scope-top">
                  <span class="kb-radio" :class="{ active: form.visibility === item.value }" />
                  <span class="kb-scope-title">{{ item.label }}</span>
                </span>
                <span class="kb-scope-desc">{{ item.desc }}</span>
              </button>
            </div>
          </n-form-item>
          <n-form-item label="归属部门">
            <n-tree-select
              v-model:value="form.deptId"
              :options="deptOptions"
              :disabled="form.visibility !== 'department'"
              filterable
              clearable
              placeholder="选择归属部门"
            />
          </n-form-item>
          <n-form-item label="描述">
            <n-input
              v-model:value="form.description"
              type="textarea"
              :maxlength="200"
              show-count
              :autosize="{ minRows: 3, maxRows: 4 }"
              placeholder="这个知识库收录什么内容"
            />
          </n-form-item>
        </n-form>
      </div>
      <aside class="kb-preview">
        <div class="kb-preview-head">
          <span class="kb-preview-title">权限预览</span>
          <n-tag size="small" :bordered="false" type="success">
            {{ preview.tag }}
          </n-tag>
        </div>
        <div class="kb-preview-row">
          <span>可见成员</span><b>{{ preview.count }}</b>
        </div>
        <div class="kb-preview-row">
          <span>可见范围</span><b>{{ preview.scope }}</b>
        </div>
        <div class="kb-preview-row">
          <span>检索条件</span><b>具备 kb.ask</b>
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
          取消
        </n-button>
        <n-button type="primary" @click="submit">
          创建知识库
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
  font-size: 12px;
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
  font-size: 12px;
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
  font-size: 14px;
  font-weight: 500;
}

.kb-preview-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  font-size: 12px;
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
