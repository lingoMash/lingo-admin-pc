<script setup lang="ts">
import type { FormRules } from 'naive-ui'
import type { DictTypePayload } from '@/service'
import { useBoolean } from '@/hooks'
import { createDictType, updateDictType } from '@/service'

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
const modalTitle = computed(() => (modalType.value === 'add' ? '新增字典类型' : '编辑字典类型'))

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
  code: [
    { required: true, message: '请输入字典编码', trigger: ['input', 'blur'] },
    {
      pattern: /^[A-Z][\w.-]*$/i,
      message: '字典编码需以字母开头，仅可包含字母、数字、下划线、点与短横线',
      trigger: ['input', 'blur'],
    },
  ],
  name: {
    required: true,
    message: '请输入字典名称',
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
      <n-form-item label="字典编码" path="code">
        <n-input v-model:value="formModel.code" :disabled="modalType === 'edit'" placeholder="Eg: gender" />
      </n-form-item>
      <n-form-item label="字典名称" path="name">
        <n-input v-model:value="formModel.name" placeholder="Eg: 性别" />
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
