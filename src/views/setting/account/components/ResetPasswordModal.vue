<script setup lang="ts">
import type { FormInst, FormRules } from 'naive-ui'
import { useBoolean } from '@/hooks'
import { resetUserPassword } from '@/service'
import { $t } from '@/utils/i18n'

const emit = defineEmits<{
  success: []
}>()

const { bool: modalVisible, setTrue: showModal, setFalse: hiddenModal } = useBoolean(false)
const { bool: submitLoading, setTrue: startLoading, setFalse: endLoading } = useBoolean(false)

const formRef = ref<FormInst | null>(null)
const targetUser = shallowRef<Entity.User | null>(null)
const form = ref({ password: '', confirmPassword: '' })

const modalTitle = computed(() =>
  $t('system.user.resetPasswordTitle', { name: targetUser.value?.userName ?? '' }),
)

function openModal(user: Entity.User) {
  targetUser.value = user
  form.value = { password: '', confirmPassword: '' }
  showModal()
}

function closeModal() {
  hiddenModal()
  endLoading()
}

defineExpose({ openModal })

const rules = computed<FormRules>(() => ({
  password: [
    { required: true, message: $t('system.user.passwordRequired'), trigger: ['input', 'blur'] },
    { min: 6, max: 64, message: $t('system.user.passwordLength'), trigger: ['input', 'blur'] },
  ],
  confirmPassword: [
    { required: true, message: $t('system.user.confirmPasswordRequired'), trigger: ['input', 'blur'] },
    {
      validator: (_rule, value: string) => value === form.value.password,
      message: $t('system.user.passwordMismatch'),
      trigger: ['input', 'blur'],
    },
  ],
}))

async function submitModal() {
  await formRef.value?.validate()
  if (!targetUser.value?.id)
    return
  startLoading()
  try {
    const res = await resetUserPassword(targetUser.value.id, form.value.password)
    if (res.isSuccess) {
      window.$message.success($t('system.user.resetSuccess'))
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
    class="w-500px"
    :segmented="{
      content: true,
      action: true,
    }"
  >
    <n-form ref="formRef" :rules="rules" label-placement="left" :model="form" :label-width="100">
      <n-form-item :label="$t('system.user.userName')">
        <n-input :value="targetUser?.userName" disabled />
      </n-form-item>
      <n-form-item :label="$t('system.user.newPassword')" path="password">
        <n-input
          v-model:value="form.password"
          type="password"
          show-password-on="click"
          :placeholder="$t('common.inputPlaceholder')"
        />
      </n-form-item>
      <n-form-item :label="$t('system.user.confirmPassword')" path="confirmPassword">
        <n-input
          v-model:value="form.confirmPassword"
          type="password"
          show-password-on="click"
          :placeholder="$t('common.inputPlaceholder')"
        />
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
