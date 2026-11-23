<script setup lang="ts">
import type { FormRules } from 'naive-ui'
import type { DictItemPayload } from '@/service'
import { useBoolean } from '@/hooks'
import { createDictItem, updateDictItem } from '@/service'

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
  const prefix = modalType.value === 'add' ? '新增' : '编辑'
  return typeName ? `${prefix}「${typeName}」字典项` : `${prefix}字典项`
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
      window.$message.success(modalType.value === 'add' ? '新增成功' : '编辑成功')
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
    message: '请输入字典标签',
    trigger: ['input', 'blur'],
  },
  value: {
    required: true,
    message: '请输入字典值',
    trigger: ['input', 'blur'],
  },
  sort: {
    required: true,
    type: 'number',
    message: '请输入排序值',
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
      <n-form-item label="字典标签" path="label">
        <n-input v-model:value="formModel.label" placeholder="Eg: 男" />
      </n-form-item>
      <n-form-item label="字典值" path="value">
        <n-input v-model:value="formModel.value" placeholder="Eg: 1" />
      </n-form-item>
      <n-form-item label="排序" path="sort">
        <n-input-number v-model:value="formModel.sort" :min="0" />
      </n-form-item>
      <n-form-item label="状态" path="status">
        <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
          <template #checked>
            启用
          </template>
          <template #unchecked>
            禁用
          </template>
        </n-switch>
      </n-form-item>
      <n-form-item label="备注" path="remark">
        <n-input v-model:value="formModel.remark" type="textarea" :rows="3" />
      </n-form-item>
    </n-form>
    <template #action>
      <n-space justify="center">
        <n-button @click="closeModal">
          取消
        </n-button>
        <n-button type="primary" :loading="submitLoading" @click="submitModal">
          提交
        </n-button>
      </n-space>
    </template>
  </n-modal>
</template>
