<script setup lang="ts">
import type { FormItemRule } from 'naive-ui'
import type { PostPayload } from '@/service'
import { useBoolean, useDict } from '@/hooks'
import { createPost, updatePost } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)
const { label } = useDict()

interface PostForm {
  id?: string
  name: string
  description: string
  sort: number
  status: 0 | 1
}

const formDefault: PostForm = {
  name: '',
  description: '',
  sort: 0,
  status: 1,
}
const formModel = ref<PostForm>({ ...formDefault })

type ModalType = 'add' | 'edit'
const modalType = shallowRef<ModalType>('add')
const modalTitle = computed(() => $t(modalType.value === 'add' ? 'system.post.addTitle' : 'system.post.editTitle'))

function openModal(type: ModalType = 'add', data?: Entity.Post) {
  modalType.value = type
  if (type === 'edit' && data) {
    formModel.value = {
      id: data.id,
      name: data.name,
      description: data.description,
      sort: data.sort,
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
  name: {
    required: true,
    message: $t('system.post.nameRequired'),
    trigger: ['input', 'blur'],
  },
  description: {
    required: true,
    message: $t('system.post.descriptionRequired'),
    trigger: ['input', 'blur'],
  },
}

const formRef = ref()
async function submitModal() {
  await formRef.value?.validate()
  startLoading()
  try {
    const payload: PostPayload = {
      name: formModel.value.name.trim(),
      description: formModel.value.description.trim(),
      sort: formModel.value.sort ?? 0,
      status: formModel.value.status,
    }
    const res = modalType.value === 'add'
      ? await createPost(payload)
      : await updatePost(formModel.value.id!, payload)

    if (res.isSuccess) {
      window.$message.success($t(modalType.value === 'add' ? 'system.post.createSuccess' : 'system.post.updateSuccess'))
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
        <n-form-item-grid-item :span="1" :label="$t('system.post.name')" path="name">
          <n-input v-model:value="formModel.name" :maxlength="64" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="1" :label="$t('system.post.sort')" path="sort">
          <n-input-number v-model:value="formModel.sort" :min="0" />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.post.description')" path="description">
          <n-input
            v-model:value="formModel.description"
            type="textarea"
            :maxlength="2000"
            show-count
            :autosize="{ minRows: 3, maxRows: 6 }"
          />
        </n-form-item-grid-item>
        <n-form-item-grid-item :span="2" :label="$t('system.post.status')" path="status">
          <n-switch v-model:value="formModel.status" :checked-value="1" :unchecked-value="0">
            <template #checked>
              {{ label('common_status', 1, '启用') }}
            </template>
            <template #unchecked>
              {{ label('common_status', 0, '禁用') }}
            </template>
          </n-switch>
        </n-form-item-grid-item>
      </n-grid>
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
