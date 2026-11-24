<script setup lang="ts">
import UserAvatarUploader from './UserAvatarUploader.vue'
import UserPasswordForm from './UserPasswordForm.vue'
import { useAuthStore } from '@/store'
import { $t } from '@/utils/i18n'

const authStore = useAuthStore()

const roleText = computed(() => {
  const roles = authStore.userInfo?.role
  return roles?.length ? roles.join(' / ') : $t('userCenter.notSet')
})
</script>

<template>
  <n-space vertical :size="16">
    <n-card :title="$t('userCenter.title')">
      <n-flex align="center" :size="24" :wrap="false">
        <UserAvatarUploader :size="112" />

        <div class="min-w-0 flex-1">
          <div class="text-lg font-medium">
            {{ authStore.userInfo?.nickname || authStore.userInfo?.userName }}
          </div>
          <div class="mt-1 text-sm op-60">
            {{ $t('userCenter.avatarTip') }}
          </div>
          <n-descriptions class="mt-4" label-placement="left" :column="2" bordered>
            <n-descriptions-item :label="$t('userCenter.userName')">
              {{ authStore.userInfo?.userName || $t('userCenter.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('userCenter.nickname')">
              {{ authStore.userInfo?.nickname || $t('userCenter.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('userCenter.dept')">
              {{ authStore.userInfo?.deptName || $t('userCenter.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('userCenter.post')">
              {{ authStore.userInfo?.postName || $t('userCenter.notSet') }}
            </n-descriptions-item>
            <n-descriptions-item :label="$t('userCenter.role')" :span="2">
              {{ roleText }}
            </n-descriptions-item>
          </n-descriptions>
        </div>
      </n-flex>
    </n-card>

    <n-card :title="$t('userCenter.passwordTitle')">
      <UserPasswordForm />
    </n-card>
  </n-space>
</template>
