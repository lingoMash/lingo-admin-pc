<script setup lang="ts">
import type { FormRules } from 'naive-ui'
import type { DictTypePayload } from '@/service'
import { useBoolean } from '@/hooks'
import { createDictType, updateDictType } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const formDefault: DictTypePayload & { id?: string } = {
  code: '',
  name: '',
  status: 1,
  remark: '',
}
const formModel = ref<DictTypePayload & { id?: string }>({ ...formDefault })

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => $t(modalType.value === 'add' ? 'system.dict.addTypeTitle' : 'system.dict.editTypeTitle'))

function openModal(type: ModalType = 'add', data?: Entity.DictType) {
  modalType.value = type
  if (type === 'edit' && data) {
    formModel.value = {
      id: data.id,
      code: data.code,
      name: data.name,
      status: data.status,
      remark: data.remark ?? '',
    }
  }
  else {
    formModel.value = { ...formDefault }
  }
  showModal()
}

function closeModal() {
  hiddenModal()
  endLoading()
}

defineExpose({ openModal })

const formRef = ref()
async function submitModal() {
  await formRef.value?.validate()
  startLoading()
  try {
    const payload: DictTypePayload = {
      code: formModel.value.code.trim(),
      name: formModel.value.name.trim(),
      status: formModel.value.status,
      remark: formModel.value.remark?.trim() || null,
    }
    const res = modalType.value === 'add'
      ? await createDictType(payload)
      : await updateDictType(formModel.value.id!, payload)

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.dict.createSuccess' : 'system.dict.updateSuccess'))
      emit('success')
      closeModal()
    }
  }
  finally {
    endLoading()
  }
}

const rules: FormRules = {
  code: [
    { required: true, message: $t('system.dict.codeRequired'), trigger: ['input', 'blur'] },
    {
      pattern: /^[A-Z][\w.-]*$/i,
      message: $t('system.dict.codeRule'),
      trigger: ['input', 'blur'],
    },
  ],
  name: {
    required: true,
    message: $t('system.dict.nameRequired'),
    trigger: ['input', 'blur'],
  },
}
</script>

<template>
  <n-modal
    v-model:show="modalVisible"
    :mask-closable="false"
    preset="card"
    :title="modalTitle"
    class="w-600px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-form ref="formRef" :rules="rules" label-placement="left" :model="formModel" :label-width="90">
      <n-form-item :label="$t('system.dict.code')" path="code">
        <n-input v-model:value="formModel.code" :disabled="modalType === 'edit'" :placeholder="$t('system.dict.codePlaceholder')" />
      </n-form-item>
      <n-form-item :label="$t('system.dict.name')" path="name">
        <n-input v-model:value="formModel.name" :placeholder="$t('system.dict.namePlaceholder')" />
      </n-form-item>
      <n-form-item :label="$t('system.dict.status')" path="status">
        <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
          <template #checked>
            {{ $t('system.dict.enabled') }}
          </template>
          <template #unchecked>
            {{ $t('system.dict.disabled') }}
          </template>
        </n-switch>
      </n-form-item>
      <n-form-item :label="$t('system.dict.remark')" path="remark">
        <n-input v-model:value="formModel.remark" type="textarea" :rows="3" />
      </n-form-item>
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
