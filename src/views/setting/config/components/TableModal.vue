<script setup lang="ts">
import type { FormItemRule } from 'naive-ui'
import type { ConfigCreatePayload, ConfigUpdatePayload } from '@/service'
import { useBoolean, useDict } from '@/hooks'
import { createConfig, updateConfig } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { label } = useDict()

interface ConfigForm {
  id?: string
  key: string
  name: string
  value: string
  remark: string
  status: 0 | 1
}

const formDefault: ConfigForm = {
  key: '',
  name: '',
  value: '',
  remark: '',
  status: 1,
}
const formModel = ref<ConfigForm>({ ...formDefault })

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => $t(modalType.value === 'add' ? 'system.config.addTitle' : 'system.config.editTitle'))

function openModal(type: ModalType = 'add', data?: Entity.Config) {
  modalType.value = type
  if (type === 'edit' && data) {
    formModel.value = {
      id: data.id,
      key: data.key,
      name: data.name,
      value: data.value,
      remark: data.remark ?? '',
      status: data.status,
    }
  }
  else {
    formModel.value = { ...formDefault }
  }
  showModal()
}

defineExpose({ openModal })

function closeModal() {
  hiddenModal()
  endLoading()
}

const rules: Record<string, FormItemRule | FormItemRule[]> = {
  key: [
    {
      required: true,
      message: $t('system.config.keyRequired'),
      trigger: ['input', 'blur'],
    },
    {
      pattern: /^[a-z][\w.-]*$/i,
      message: $t('system.config.keyRule'),
      trigger: ['input', 'blur'],
    },
  ],
  name: {
    required: true,
    message: $t('system.config.nameRequired'),
    trigger: ['input', 'blur'],
  },
}

const formRef = ref()
async function submitModal() {
  await formRef.value?.validate()
  startLoading()
  try {
    const common: ConfigUpdatePayload = {
      name: formModel.value.name.trim(),
      value: formModel.value.value,
      remark: formModel.value.remark.trim() || null,
      status: formModel.value.status,
    }
    const res = modalType.value === 'add'
      ? await createConfig({
        key: formModel.value.key.trim(),
        ...common,
      } satisfies ConfigCreatePayload)
      : await updateConfig(formModel.value.id!, common)

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.config.createSuccess' : 'system.config.updateSuccess'))
      emit('success')
      closeModal()
    }
  }
  finally {
    endLoading()
  }
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    :mask-closable="false"
    preset="card"
    :title="modalTitle"
    class="w-640px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-form
      ref="formRef"
      :rules="rules"
      label-placement="left"
      :label-width="100"
      :model="formModel"
    >
      <n-grid :cols="2" :x-gap="18">
        <n-form-item-grid-item :span="1" :label="$t('system.config.key')" path="key">
          <n-input
            v-model:value="formModel.key"
            :disabled="modalType === 'edit'"
            :maxlength="128"
            placeholder="system.name"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.config.status')" path="status">
          <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
            <template #checked>
              {{ label('common_status', 1, '启用') }}
            </template>
            <template #unchecked>
              {{ label('common_status', 0, '禁用') }}
            </template>
          </n-switch>
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.config.name')" path="name">
          <n-input v-model:value="formModel.name" :maxlength="64" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.config.value')" path="value">
          <n-input
            v-model:value="formModel.value"
            type="textarea"
            :maxlength="2000"
            show-count
            :autosize="{ minRows: 3, maxRows: 8 }"
            :placeholder="$t('system.config.valuePlaceholder')"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.config.remark')" path="remark">
          <n-input
            v-model:value="formModel.remark"
            type="textarea"
            :maxlength="500"
            show-count
            :autosize="{ minRows: 2, maxRows: 4 }"
          />
        </n-form-item-grid-item>
      </n-grid>
      <n-text depth="3" class="key-tip">
        {{ $t('system.config.keyTip') }}
      </n-text>
    </n-form>
    <template #action>
      <n-space justify="center">
        <n-button @click="closeModal">
          {{ $t('common.cancel') }}
        </n-button>
        <n-button type="primary" :loading="submitLoading" @click="submitModal">
          {{ $t('common.submit') }}
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
.key-tip {
  font-size: 12px;
}
</style>
