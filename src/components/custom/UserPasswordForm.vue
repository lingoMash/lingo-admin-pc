<script setup lang="ts">
import type { FormRules } from 'naive-ui'
import { changePassword } from '@/service'
import { useAuthStore } from '@/store'
import { $t } from '@/utils/i18n'

const props = withDefaults(defineProps<{
  /** 表单标签位置：页面用 left，弹窗用 top */
  labelPlacement?: 'left' | 'top'
  /** 左侧标签宽度，仅 labelPlacement=left 时生效 */
  labelWidth?: number
}>(), {
  labelPlacement: 'left',
  labelWidth: 100,
})

const emit = defineEmits<{
  /** 改密成功且令牌已失效；调用方负责跳转登录页 */
  success: []
}>()

const authStore = useAuthStore()
const submitting = ref(false)
const formRef = ref()

const form = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const rules = computed<FormRules>(() => ({
  oldPassword: {
    required: true,
    message: $t('userCenter.oldPasswordRequired'),
    trigger: ['input', 'blur'],
  },
  newPassword: [
    {
      required: true,
      message: $t('userCenter.newPasswordRequired'),
      trigger: ['input', 'blur'],
    },
    {
      validator(_rule, value: string) {
        return value.length >= 6 && value.length <= 64
          ? true
          : new Error($t('userCenter.passwordLength'))
      },
      trigger: ['input', 'blur'],
    },
  ],
  confirmPassword: [
    {
      required: true,
      message: $t('userCenter.confirmPasswordRequired'),
      trigger: ['input', 'blur'],
    },
    {
      validator(_rule, value: string) {
        return value === form.newPassword
          ? true
          : new Error($t('userCenter.passwordMismatch'))
      },
      trigger: ['input', 'blur'],
    },
  ],
}))

async function submit() {
  await formRef.value?.validate()
  submitting.value = true
  try {
    const res = await changePassword(form.oldPassword, form.newPassword)
    if (res.isSuccess) {
      window.$message.success($t('userCenter.passwordUpdated'))
      await authStore.logout(false)
      emit('success')
    }
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <n-alert type="info" :show-icon="false" class="mb-4">
    {{ $t('userCenter.passwordTip') }}
  </n-alert>
  <n-form
    ref="formRef"
    :model="form"
    :rules="rules"
    :label-placement="props.labelPlacement"
    :label-width="props.labelPlacement === 'left' ? props.labelWidth : undefined"
  >
    <n-form-item :label="$t('userCenter.oldPassword')" path="oldPassword">
      <n-input v-model:value="form.oldPassword" type="password" show-password-on="click" />
    </n-form-item>
    <n-form-item :label="$t('userCenter.newPassword')" path="newPassword">
      <n-input v-model:value="form.newPassword" type="password" show-password-on="click" />
    </n-form-item>
    <n-form-item :label="$t('userCenter.confirmPassword')" path="confirmPassword">
      <n-input v-model:value="form.confirmPassword" type="password" show-password-on="click" />
    </n-form-item>
    <n-form-item :show-label="false">
      <n-button
        type="primary"
        :loading="submitting"
        :block="props.labelPlacement === 'top'"
        attr-type="button"
        @click="submit"
      >
        {{ $t('userCenter.submit') }}
      </n-button>
    </n-form-item>
  </n-form>
</template>
