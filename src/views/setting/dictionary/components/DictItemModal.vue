<script setup lang="ts">
import type { FormRules } from 'naive-ui'
import type { DictItemPayload } from '@/service'
import { useBoolean } from '@/hooks'
import { createDictItem, updateDictItem } from '@/service'
import { $t } from '@/utils/i18n'

interface Props {
  typeId?: string | null
  typeName?: string
}

const { typeId = null, typeName = '' } = defineProps<Props>()

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const formDefault: DictItemPayload & { id?: string } = {
  typeId: '',
  label: '',
  value: '',
  sort: 0,
  status: 1,
  remark: '',
}
const formModel = ref<DictItemPayload & { id?: string }>({ ...formDefault })

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => {
  const key = modalType.value === 'add'
    ? (typeName ? 'system.dict.addItemTitleWithType' : 'system.dict.addItemTitle')
    : (typeName ? 'system.dict.editItemTitleWithType' : 'system.dict.editItemTitle')
  return $t(key, { name: typeName })
})

function openModal(type: ModalType = 'add', data?: Entity.DictItem) {
  modalType.value = type
  if (type === 'edit' && data) {
    formModel.value = {
      id: data.id,
      typeId: data.typeId,
      label: data.label,
      value: data.value,
      sort: data.sort,
      status: data.status,
      remark: data.remark ?? '',
    }
  }
  else {
    formModel.value = { ...formDefault, typeId: typeId ?? '' }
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
    const payload: DictItemPayload = {
      typeId: typeId ?? formModel.value.typeId,
      label: formModel.value.label.trim(),
      value: formModel.value.value.trim(),
      sort: formModel.value.sort,
      status: formModel.value.status,
      remark: formModel.value.remark?.trim() || null,
    }
    const res = modalType.value === 'add'
      ? await createDictItem(payload)
      : await updateDictItem(formModel.value.id!, payload)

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
  label: {
    required: true,
    message: $t('system.dict.itemLabelRequired'),
    trigger: ['input', 'blur'],
  },
  value: {
    required: true,
    message: $t('system.dict.itemValueRequired'),
    trigger: ['input', 'blur'],
  },
  sort: {
    required: true,
    type: 'number',
    message: $t('system.dict.sortRequired'),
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
      <n-form-item :label="$t('system.dict.itemLabel')" path="label">
        <n-input v-model:value="formModel.label" :placeholder="$t('system.dict.itemLabelPlaceholder')" />
      </n-form-item>
      <n-form-item :label="$t('system.dict.itemValue')" path="value">
        <n-input v-model:value="formModel.value" placeholder="Eg: 1" />
      </n-form-item>
      <n-form-item :label="$t('system.dict.sort')" path="sort">
        <n-input-number v-model:value="formModel.sort" :min="0" />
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
